import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import handler, { MAX_BODY_BYTES, SYSTEM_PROMPT, parseChoice, validateChoose } from '../api/choose.js'

function makeReq({ method = 'POST', body, headers = {} } = {}) {
  return { method, body, headers }
}
function makeRes() {
  const res = { statusCode: 0, body: undefined, headers: {} }
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (value) => {
    res.body = value
    return res
  }
  res.setHeader = (name, value) => {
    res.headers[name] = value
  }
  return res
}

const OPTIONS = [
  { id: 'yes', label: 'Ναι, θέλω' },
  { id: 'no', label: 'Όχι, τώρα όχι' },
]
const valid = { question: 'Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;', options: OPTIONS, transcript: 'ναι' }

const realFetch = globalThis.fetch
let fetchCalls
/** The provider's reply: the model's message content. */
function provider(content, status = 200) {
  globalThis.fetch = async (url, init) => {
    fetchCalls.push({ url, init })
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => ({ choices: [{ message: { content } }] }),
    }
  }
}
beforeEach(() => {
  fetchCalls = []
  process.env.GEMINI_API_KEY = 'test-key'
  process.env.GEMINI_MODEL = 'test-model'
})
afterEach(() => {
  globalThis.fetch = realFetch
})

async function call(body, extra = {}) {
  const res = makeRes()
  await handler(makeReq({ body, ...extra }), res)
  return res
}

test('choose: a valid request returns the chosen id; the model gets no tools and must answer JSON', async () => {
  provider('{"option": "yes"}')
  const res = await call(valid)
  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.body, { option: 'yes' })
  const sent = JSON.parse(fetchCalls[0].init.body)
  assert.equal(sent.tools, undefined)
  assert.deepEqual(sent.response_format, { type: 'json_object' })
  assert.equal(sent.messages[0].content, SYSTEM_PROMPT)
  assert.match(SYSTEM_PROMPT, /exactly one option id/)
  assert.match(SYSTEM_PROMPT, /null/)
  assert.equal(fetchCalls[0].init.headers.Authorization, 'Bearer test-key')
})

test('choose: an id not in the options, null, or non-JSON from the model becomes null', async () => {
  for (const content of ['{"option": "delete_all"}', '{"option": null}', 'Ναι, θέλω', '```json\n{"option": 5}\n```']) {
    provider(content)
    const res = await call(valid)
    assert.deepEqual(res.body, { option: null }, content)
  }
  assert.equal(parseChoice('```json\n{"option":"no"}\n```', OPTIONS), 'no')
})

test('choose: oversized bodies are rejected before any model call', async () => {
  provider('{"option":"yes"}')
  const big = { ...valid, transcript: 'α'.repeat(MAX_BODY_BYTES) }
  assert.equal((await call(big)).statusCode, 413)
  assert.equal((await call(valid, { headers: { 'content-length': String(MAX_BODY_BYTES + 1) } })).statusCode, 413)
  assert.equal(fetchCalls.length, 0)
})

test('choose: invalid questions, transcripts and options are rejected', async () => {
  provider('{"option":"yes"}')
  const bad = [
    { ...valid, question: '' },
    { ...valid, question: 'α'.repeat(201) },
    { ...valid, transcript: 'α'.repeat(201) },
    { ...valid, transcript: 5 },
    { ...valid, options: [] },
    { ...valid, options: Array.from({ length: 7 }, (_, i) => ({ id: `o${i}`, label: `L${i}` })) },
    { ...valid, options: [{ id: 'yes', label: 'a' }, { id: 'yes', label: 'b' }] },
    { ...valid, options: [{ id: 3, label: 'x' }] },
    { ...valid, options: [{ id: 'yes' }] },
    { ...valid, options: 'yes,no' },
  ]
  for (const body of bad) {
    const res = await call(body)
    assert.equal(res.statusCode, 400, JSON.stringify(body).slice(0, 80))
  }
  assert.equal(fetchCalls.length, 0)
  assert.equal(validateChoose(valid).ok, true)
  assert.equal((await call(valid, { method: 'GET' })).statusCode, 405)
})

test('choose: provider errors return a status only, never the provider body; rate limit passes as 429', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({ error: { message: 'secret detail' } }) })
  const failed = await call(valid)
  assert.equal(failed.statusCode, 502)
  assert.ok(!JSON.stringify(failed.body).includes('secret'))

  provider('', 429)
  assert.equal((await call(valid)).statusCode, 429)

  globalThis.fetch = async (_url, init) => {
    assert.ok(init.signal, 'fetch gets an abort signal for the 8 s timeout')
    throw Object.assign(new Error('aborted'), { name: 'AbortError' })
  }
  assert.equal((await call(valid)).statusCode, 504)
})
