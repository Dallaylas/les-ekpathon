// Vercel Node function: understands one answer in the voice "add a medicine"
// flow. The browser sends the question, its kind, the allowed options and
// what the user said; the model returns only a value of that shape. It
// writes nothing: the browser checks the value and keeps the flow.
//
//   options   one option id, or null
//   multi     an array of option ids the user named, or null
//   duration  { "count": "<1-999>", "unit": "<option id>" }, { "ongoing": true }, or null
//
// Env (server only): GEMINI_API_KEY, GEMINI_MODEL — the same as api/agent.js.

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'

export const MAX_BODY_BYTES = 4 * 1024
export const FIELD_TIMEOUT_MS = 8_000
const MAX_QUESTION_CHARS = 200
const MAX_TRANSCRIPT_CHARS = 200
const MAX_OPTIONS = 6
const KINDS = new Set(['options', 'multi', 'duration'])

export const SYSTEM_PROMPT = `You read a user's spoken answer, in Greek, to one question while they add a medicine to an app. Return JSON only: {"value": ...}.
- kind "options": the one option id the user chose, or null.
- kind "multi": an array of every option id the user named, or null.
- kind "duration": {"count": "<number>", "unit": "<option id>"} for a number of days, weeks or months, {"ongoing": true} if the user says there is no end (e.g. "συνέχεια", "για πάντα"), or null.
Use only what the user said. Never guess, suggest or invent a value. If the answer does not give the value, return {"value": null}.`

const isString = (value) => typeof value === 'string'

export function validateField(body) {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'body must be an object' }
  const { question, kind, options, transcript } = body
  if (!isString(question) || !question.trim() || question.length > MAX_QUESTION_CHARS) return { ok: false, error: 'invalid question' }
  if (!KINDS.has(kind)) return { ok: false, error: 'kind must be options, multi or duration' }
  if (!isString(transcript) || !transcript.trim() || transcript.length > MAX_TRANSCRIPT_CHARS) return { ok: false, error: 'invalid transcript' }
  if (!Array.isArray(options) || options.length < 1 || options.length > MAX_OPTIONS) return { ok: false, error: 'options must have 1 to 6 items' }
  const ids = new Set()
  for (const o of options) {
    if (typeof o !== 'object' || o === null || !isString(o.id) || !o.id || o.id.length > 40 || !isString(o.label) || !o.label || o.label.length > 80 || ids.has(o.id)) {
      return { ok: false, error: 'each option needs a unique string id and a string label' }
    }
    ids.add(o.id)
  }
  return { ok: true, value: { question, kind, transcript, options: options.map(({ id, label }) => ({ id, label })) } }
}

/** The model's value, only if it has the right shape for the kind and uses listed ids. */
export function parseValue(text, kind, options) {
  if (!isString(text)) return null
  let value
  try {
    value = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))?.value
  } catch {
    return null
  }
  const ids = options.map((o) => o.id)
  if (kind === 'options') return isString(value) && ids.includes(value) ? value : null
  if (kind === 'multi') {
    if (!Array.isArray(value) || value.length === 0 || !value.every((v) => isString(v) && ids.includes(v))) return null
    return [...new Set(value)]
  }
  if (typeof value !== 'object' || value === null) return null
  if (value.ongoing === true) return { ongoing: true }
  const count = typeof value.count === 'number' ? String(value.count) : value.count
  return isString(count) && /^[1-9]\d{0,2}$/.test(count) && ids.includes(value.unit) ? { count, unit: value.unit } : null
}

async function readBody(req) {
  const declared = Number(req.headers?.['content-length'])
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { tooLarge: true }
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body)
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return { tooLarge: true }
    return { value: typeof req.body === 'string' ? JSON.parse(req.body) : req.body }
  }
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) return { tooLarge: true }
    chunks.push(chunk)
  }
  return { value: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'method_not_allowed' })
  }
  let body
  try {
    const read = await readBody(req)
    if (read.tooLarge) return res.status(413).json({ error: 'body_too_large' })
    body = read.value
  } catch {
    return res.status(400).json({ error: 'invalid_json' })
  }
  const check = validateField(body)
  if (!check.ok) return res.status(400).json({ error: 'invalid_request', detail: check.error })
  const { question, kind, options, transcript } = check.value

  const apiKey = process.env.GEMINI_API_KEY
  const model = process.env.GEMINI_MODEL
  if (!model) return res.status(500).json({ error: 'GEMINI_MODEL is not set.' })
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY is not set.' })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FIELD_TIMEOUT_MS)
  let response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: JSON.stringify({ question, kind, options, said: transcript }) },
        ],
        response_format: { type: 'json_object' },
      }),
    })
  } catch (error) {
    clearTimeout(timer)
    if (error?.name === 'AbortError') return res.status(504).json({ error: 'model_timeout' })
    return res.status(502).json({ error: 'model_unreachable' })
  }
  clearTimeout(timer)
  if (response.status === 429) return res.status(429).json({ error: 'model_rate_limited' })
  if (!response.ok) return res.status(502).json({ error: 'model_error', status: response.status })
  let data
  try {
    data = await response.json()
  } catch {
    return res.status(502).json({ error: 'model_bad_response' })
  }
  return res.status(200).json({ value: parseValue(data?.choices?.[0]?.message?.content, kind, options) })
}
