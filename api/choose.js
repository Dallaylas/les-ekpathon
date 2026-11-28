// Vercel Node function: understands what the user says during first launch.
// The browser sends one question, its allowed options, a short description
// of the screen and what the user said. The model either picks one option id
// (an answer) or gives a short Greek reply (a question about the screen). It
// writes nothing: the browser checks the id against its own list and applies it.
//
// Env (server only): GEMINI_API_KEY, GEMINI_MODEL — the same as api/agent.js.

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'

export const MAX_BODY_BYTES = 4 * 1024
export const CHOOSE_TIMEOUT_MS = 8_000
export const MAX_QUESTION_CHARS = 200
export const MAX_TRANSCRIPT_CHARS = 200
export const MAX_CONTEXT_CHARS = 300
export const MAX_ANSWER_CHARS = 300
export const MAX_OPTIONS = 6
const MAX_ID_CHARS = 40
const MAX_LABEL_CHARS = 80

export const SYSTEM_PROMPT = `You help a user, in Greek, through the first-launch setup of a medicines app. You get the screen's question, a short description of the screen, its options, and what the user said.
Answer with JSON only: {"option": "<id or null>", "answer": "<Greek text or null>"}.
- If the user chose an option, return exactly one option id from the list and "answer": null.
- If the user asked a question, return "option": null and a short answer in Greek of at most 2 sentences, explaining only what this screen offers and what each option does.
- Do not give medical advice, doses, or recommendations about medicines. For a question about a medicine, answer that it can be asked after the setup is finished.
- If what the user said is unclear, return "option": null and say so in one short Greek sentence.
Never add anything else.`

const isString = (value) => typeof value === 'string'

/**
 * Checks the body: question (string, max 200), options (1 to 6, { id, label }
 * strings, unique ids), transcript (string, max 200). Nothing else is used.
 * @returns {{ ok: true, value: { question: string, options: { id: string, label: string }[], transcript: string } } | { ok: false, error: string }}
 */
export function validateChoose(body) {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'body must be an object' }
  const { question, options, transcript, context } = body
  if (!isString(question) || !question.trim() || question.length > MAX_QUESTION_CHARS) {
    return { ok: false, error: `question must be a string of at most ${MAX_QUESTION_CHARS} characters` }
  }
  if (!isString(transcript) || !transcript.trim() || transcript.length > MAX_TRANSCRIPT_CHARS) {
    return { ok: false, error: `transcript must be a string of at most ${MAX_TRANSCRIPT_CHARS} characters` }
  }
  if (context !== undefined && (!isString(context) || context.length > MAX_CONTEXT_CHARS)) {
    return { ok: false, error: `context must be a string of at most ${MAX_CONTEXT_CHARS} characters` }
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
    value: { question, transcript, context: context ?? '', options: options.map(({ id, label }) => ({ id, label })) },
  }
}

/** Trims and caps a reply at MAX_ANSWER_CHARS, cutting at the last sentence end that fits. */
export function cutAnswer(text, max = MAX_ANSWER_CHARS) {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const head = clean.slice(0, max)
  const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('; '), head.lastIndexOf('! '), head.lastIndexOf(';'))
  const sentenceEnd = /[.;!;]$/.test(head) ? head.length : end > 0 ? end + 1 : -1
  return (sentenceEnd > 0 ? head.slice(0, sentenceEnd) : head.slice(0, head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : max)).trim()
}

/**
 * The model's reply as { option, answer }: an option id only if it is in the
 * list (then no answer); otherwise a short answer, or nulls.
 */
export function parseReply(text, options) {
  const none = { option: null, answer: null }
  if (!isString(text)) return none
  const json = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let value
  try {
    value = JSON.parse(json)
  } catch {
    return none
  }
  const id = value?.option
  if (isString(id) && options.some((o) => o.id === id)) return { option: id, answer: null }
  const answer = isString(value?.answer) ? cutAnswer(value.answer) : ''
  return { option: null, answer: answer || null }
}

/** The option id from the model's text, or null: only an id from the list counts. */
export function parseChoice(text, options) {
  return parseReply(text, options).option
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
  const { question, options, transcript, context } = check.value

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
            content: JSON.stringify({ screen: context, question, options, said: transcript }),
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
  return res.status(200).json(parseReply(data?.choices?.[0]?.message?.content, options))
}
