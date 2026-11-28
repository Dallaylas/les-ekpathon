// Vercel Node function: understands a spoken answer during first launch.
// The browser sends one question, its allowed options and what the user
// said; the model picks one option id, or null. It writes nothing: the
// browser checks the id against its own list and applies the choice.
//
// Env (server only): GEMINI_API_KEY, GEMINI_MODEL — the same as api/agent.js.

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'

export const MAX_BODY_BYTES = 4 * 1024
export const CHOOSE_TIMEOUT_MS = 8_000
export const MAX_QUESTION_CHARS = 200
export const MAX_TRANSCRIPT_CHARS = 200
export const MAX_OPTIONS = 6
const MAX_ID_CHARS = 40
const MAX_LABEL_CHARS = 80

export const SYSTEM_PROMPT = `You map a user's spoken answer, in Greek, to one of the options of a question in a medicines app.
Choose exactly one option id for what the user said, or null if it does not match any option.
Answer with JSON only: {"option": "<id>"} or {"option": null}. Do not add advice or explanation.`

const isString = (value) => typeof value === 'string'

/**
 * Checks the body: question (string, max 200), options (1 to 6, { id, label }
 * strings, unique ids), transcript (string, max 200). Nothing else is used.
 * @returns {{ ok: true, value: { question: string, options: { id: string, label: string }[], transcript: string } } | { ok: false, error: string }}
 */
export function validateChoose(body) {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'body must be an object' }
  const { question, options, transcript } = body
  if (!isString(question) || !question.trim() || question.length > MAX_QUESTION_CHARS) {
    return { ok: false, error: `question must be a string of at most ${MAX_QUESTION_CHARS} characters` }
  }
  if (!isString(transcript) || !transcript.trim() || transcript.length > MAX_TRANSCRIPT_CHARS) {
    return { ok: false, error: `transcript must be a string of at most ${MAX_TRANSCRIPT_CHARS} characters` }
  }
  if (!Array.isArray(options) || options.length < 1 || options.length > MAX_OPTIONS) {
    return { ok: false, error: `options must have 1 to ${MAX_OPTIONS} items` }
  }
  const ids = new Set()
  for (const option of options) {
    if (
      typeof option !== 'object' || option === null ||
      !isString(option.id) || !option.id || option.id.length > MAX_ID_CHARS ||
      !isString(option.label) || !option.label || option.label.length > MAX_LABEL_CHARS ||
      ids.has(option.id)
    ) {
      return { ok: false, error: 'each option needs a unique string id and a string label' }
    }
    ids.add(option.id)
  }
  return {
    ok: true,
    value: { question, transcript, options: options.map(({ id, label }) => ({ id, label })) },
  }
}

/** The option id from the model's text, or null: only an id from the list counts. */
export function parseChoice(text, options) {
  if (!isString(text)) return null
  const json = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let value
  try {
    value = JSON.parse(json)
  } catch {
    return null
  }
  const id = value?.option
  return isString(id) && options.some((o) => o.id === id) ? id : null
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

  const check = validateChoose(body)
  if (!check.ok) return res.status(400).json({ error: 'invalid_request', detail: check.error })
  const { question, options, transcript } = check.value

  const apiKey = process.env.GEMINI_API_KEY
  const model = process.env.GEMINI_MODEL
  if (!model) return res.status(500).json({ error: 'GEMINI_MODEL is not set.' })
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY is not set.' })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CHOOSE_TIMEOUT_MS)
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
          {
            role: 'user',
            content: JSON.stringify({ question, options, said: transcript }),
          },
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
  // Status only: the provider's error body can echo request details.
  if (!response.ok) return res.status(502).json({ error: 'model_error', status: response.status })

  let data
  try {
    data = await response.json()
  } catch {
    return res.status(502).json({ error: 'model_bad_response' })
  }
  return res.status(200).json({ option: parseChoice(data?.choices?.[0]?.message?.content, options) })
}
