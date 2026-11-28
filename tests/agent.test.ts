import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_HISTORY,
  MAX_TOOL_STEPS,
  RATE_LIMIT_REPLY,
  RELAY_ERROR_REPLY,
  RelayError,
  STEP_LIMIT_REPLY,
  TIMEOUT_REPLY,
  createToolRouter,
  runAgentTurn,
  type ModelMessage,
  type WireMessage,
} from '../src/features/agent/agent.ts'
import { TOOL_NAMES } from '../src/features/agent/toolNames.ts'
import { TOOLS } from '../api/agent.js'

const call = (name: string, args = '{}', id = `c-${name}`) => ({
  id,
  type: 'function' as const,
  function: { name, arguments: args },
})

test('router: unknown tool name returns an error result, never throws', async () => {
  const router = createToolRouter({ list_my_medicines: () => ({ count: 0 }) })
  assert.deepEqual(await router('delete_everything', '{}'), { error: 'unknown_tool', name: 'delete_everything' })
  // A known name with no handler is also unknown.
  assert.deepEqual(await router('read_section', '{}'), { error: 'unknown_tool', name: 'read_section' })
})

test('router: bad JSON arguments and throwing handlers become error results', async () => {
  const router = createToolRouter({
    list_my_medicines: () => ({ count: 0 }),
    ask_leaflet: () => {
      throw new Error('boom')
    },
  })
  assert.deepEqual(await router('list_my_medicines', '{not json'), { error: 'bad_arguments' })
  assert.deepEqual(await router('list_my_medicines', '[1,2]'), { error: 'bad_arguments' })
  assert.deepEqual(await router('ask_leaflet', '{"medicine_id":"x","question":"y"}'), { error: 'tool_failed' })
  assert.deepEqual(await router('list_my_medicines', ''), { count: 0 })
})

test('loop: at most 6 tool steps per user turn, then a fixed reply', async () => {
  let relayCalls = 0
  let toolRuns = 0
  const relay = async (): Promise<ModelMessage> => {
    relayCalls++
    return { content: null, tool_calls: [call('list_my_medicines', '{}', `c${relayCalls}`)] }
  }
  const router = createToolRouter({
    list_my_medicines: () => {
      toolRuns++
      return { count: 0 }
    },
  })
  const result = await runAgentTurn({ history: [], userText: 'Ποια φάρμακα έχω;', relay, router })
  assert.equal(result.kind, 'step_limit')
  assert.equal(result.reply, STEP_LIMIT_REPLY)
  assert.equal(MAX_TOOL_STEPS, 6)
  assert.equal(toolRuns, MAX_TOOL_STEPS)
  assert.equal(relayCalls, MAX_TOOL_STEPS + 1)
})

test('loop: list, then sections 1 and 3 together, then one follow-up read fits in the budget', async () => {
  const steps: ModelMessage[] = [
    { content: null, tool_calls: [call('list_my_medicines', '{}', 'l')] },
    {
      content: null,
      tool_calls: [
        call('read_section', '{"medicine_id":"m1","section":1}', 's1'),
        call('read_section', '{"medicine_id":"m1","section":3}', 's3'),
      ],
    },
    { content: null, tool_calls: [call('read_section', '{"medicine_id":"m1","section":3,"from":1200}', 's3b')] },
    { content: 'Το DEPON είναι για τον πόνο και τον πυρετό.' },
  ]
  let n = 0
  const relay = async (): Promise<ModelMessage> => steps[n++]
  const router = createToolRouter({
    list_my_medicines: () => ({ count: 1, medicines: [{ id: 'm1', brand: 'DEPON' }] }),
    read_section: () => ({ text: '…', more: false }),
  })
  const result = await runAgentTurn({ history: [], userText: 'Πες μου για το Depon', relay, router })
  assert.equal(result.kind, 'model')
  assert.deepEqual(result.toolCalls, ['list_my_medicines', 'read_section', 'read_section', 'read_section'])
})

test('loop: an aborted turn ends as cancelled, with no reply and no further model calls', async () => {
  const controller = new AbortController()
  let relayCalls = 0
  const relay = async (_messages: WireMessage[], signal?: AbortSignal): Promise<ModelMessage> => {
    relayCalls++
    assert.equal(signal, controller.signal)
    return { content: null, tool_calls: [call('list_my_medicines', '{}', `c${relayCalls}`)] }
  }
  const router = createToolRouter({
    list_my_medicines: () => {
      controller.abort() // the user asked something new while this tool ran
      return { count: 0 }
    },
  })
  const result = await runAgentTurn({ history: [], userText: 'Ποια φάρμακα έχω;', relay, router, signal: controller.signal })
  assert.equal(result.kind, 'cancelled')
  assert.equal(result.reply, '')
  assert.equal(relayCalls, 1)

  // A relay call rejected by the abort is also "cancelled", not an error reply.
  const aborted = new AbortController()
  aborted.abort()
  const early = await runAgentTurn({
    history: [],
    userText: 'γεια',
    relay: async () => {
      throw new DOMException('aborted', 'AbortError')
    },
    router,
    signal: aborted.signal,
  })
  assert.equal(early.kind, 'cancelled')
})

test('loop: tool results go back as role "tool" messages, then the model answers', async () => {
  const seen: WireMessage[][] = []
  const relay = async (messages: WireMessage[]): Promise<ModelMessage> => {
    seen.push(structuredClone(messages))
    return seen.length === 1
      ? { content: null, tool_calls: [call('list_my_medicines', '{}', 'abc')] }
      : { content: 'Έχετε ένα φάρμακο, το DEPON.' }
  }
  const router = createToolRouter({ list_my_medicines: () => ({ count: 1, medicines: [{ id: 'm1', brand: 'DEPON' }] }) })
  const result = await runAgentTurn({ history: [], userText: 'Ποια φάρμακα έχω;', relay, router })
  assert.equal(result.kind, 'model')
  assert.equal(result.reply, 'Έχετε ένα φάρμακο, το DEPON.')
  assert.deepEqual(result.toolCalls, ['list_my_medicines'])
  const second = seen[1]
  assert.equal(second.at(-2)?.role, 'assistant')
  assert.deepEqual(second.at(-1), {
    role: 'tool',
    tool_call_id: 'abc',
    content: JSON.stringify({ count: 1, medicines: [{ id: 'm1', brand: 'DEPON' }] }),
  })
})

test('loop: emergency and dose pre-checks never call the model', async () => {
  let relayCalls = 0
  const relay = async (): Promise<ModelMessage> => {
    relayCalls++
    return { content: 'should not happen' }
  }
  const router = createToolRouter({})
  const emergency = await runAgentTurn({ history: [], userText: 'δεν αναπνέω', relay, router })
  const dose = await runAgentTurn({ history: [], userText: 'πόσα χάπια να πάρω;', relay, router })
  assert.equal(emergency.kind, 'emergency')
  assert.equal(dose.kind, 'dose')
  assert.equal(relayCalls, 0)
})

test('loop: only the last 10 chat messages are sent', async () => {
  let sent: WireMessage[] = []
  const relay = async (messages: WireMessage[]): Promise<ModelMessage> => {
    sent = messages
    return { content: 'ok' }
  }
  const history = Array.from({ length: 25 }, (_, i) => ({
    role: (i % 2 ? 'assistant' : 'user') as 'user' | 'assistant',
    content: `m${i}`,
  }))
  await runAgentTurn({ history, userText: 'τελευταίο', relay, router: createToolRouter({}) })
  assert.equal(sent.length, MAX_HISTORY)
  assert.deepEqual(sent.at(-1), { role: 'user', content: 'τελευταίο' })
})

test('loop: a playback call makes the reply silent; a relay failure gives a fixed reply', async () => {
  let n = 0
  const relay = async (): Promise<ModelMessage> =>
    ++n === 1 ? { content: null, tool_calls: [call('playback', '{"command":"repeat"}')] } : { content: 'Επαναλαμβάνω.' }
  const played = await runAgentTurn({
    history: [],
    userText: 'επανάλαβε',
    relay,
    router: createToolRouter({ playback: () => ({ ok: true }) }),
  })
  assert.equal(played.silent, true)

  const failed = await runAgentTurn({
    history: [],
    userText: 'γεια',
    relay: async () => {
      throw new Error('offline')
    },
    router: createToolRouter({}),
  })
  assert.equal(failed.kind, 'error')
})

test('loop: rate limit and timeout errors get their own Greek replies', async () => {
  const failWith = (status: number) =>
    runAgentTurn({
      history: [],
      userText: 'γεια',
      relay: async () => {
        throw new RelayError(status)
      },
      router: createToolRouter({}),
    })
  assert.equal((await failWith(429)).reply, RATE_LIMIT_REPLY)
  assert.equal((await failWith(504)).reply, TIMEOUT_REPLY)
  assert.equal((await failWith(500)).reply, RELAY_ERROR_REPLY)
})

test('the browser and the relay declare the same tools', () => {
  const server = TOOLS.map((t: { function: { name: string } }) => t.function.name).sort()
  assert.deepEqual(server, [...TOOL_NAMES].sort())
})
