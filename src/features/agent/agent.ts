// The agent loop: safety pre-check, then model ↔ browser tools, at most
// MAX_TOOL_STEPS rounds of tool calls per user turn. The model runs behind
// the /api/agent relay; tools run here in the browser. Pure module (explicit
// .ts imports, dependencies passed in) so node:test can run it.

import { precheck, type PrecheckKind } from './safety.ts'
import { isToolName } from './toolNames.ts'

/** Room for list → read sections 1 and 3 → one follow-up read, with a step to spare. */
export const MAX_TOOL_STEPS = 6
/** Chat messages (user and assistant text) sent with each request. */
export const MAX_HISTORY = 10
/** Tool calls answered per model step; extra calls in one step are dropped. */
export const MAX_CALLS_PER_STEP = 4

export const STEP_LIMIT_REPLY =
  'Δεν μπόρεσα να ολοκληρώσω την απάντηση. Δοκιμάστε μια πιο απλή ερώτηση, για ένα φάρμακο τη φορά.'
export const EMPTY_REPLY = 'Δεν έχω απάντηση γι’ αυτό. Ρωτήστε τον φαρμακοποιό ή τον γιατρό σας.'
export const RELAY_ERROR_REPLY =
  'Ο βοηθός δεν είναι διαθέσιμος αυτή τη στιγμή. Δοκιμάστε ξανά σε λίγο ή πατήστε «Κανονική λειτουργία».'
export const RATE_LIMIT_REPLY =
  'Έγιναν πολλές ερωτήσεις σε λίγο χρόνο. Περιμένετε ένα λεπτό και ρωτήστε ξανά.'
export const TIMEOUT_REPLY = 'Ο βοηθός άργησε πολύ να απαντήσει. Δοκιμάστε ξανά σε λίγο.'

/** A failed /api/agent call, with its HTTP status (429 rate limit, 504 model too slow). */
export class RelayError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`relay ${status}`)
    this.status = status
  }
}

function errorReply(error: unknown): string {
  const status = (error as { status?: unknown } | null)?.status
  if (status === 429) return RATE_LIMIT_REPLY
  if (status === 504) return TIMEOUT_REPLY
  return RELAY_ERROR_REPLY
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
  /** Provider data to echo back unchanged (Gemini's thought signature). */
  extra_content?: Record<string, unknown>
}

/** Messages as sent to the relay (OpenAI-compatible chat format). */
export type WireMessage =
  | ChatMessage
  | { role: 'assistant'; content: string | null; tool_calls: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }

/** What the relay returns: the model's message only. */
export interface ModelMessage {
  content: string | null
  tool_calls?: ToolCall[]
}

export type Relay = (messages: WireMessage[], signal?: AbortSignal) => Promise<ModelMessage>
export type ToolHandler = (args: Record<string, unknown>) => Promise<unknown> | unknown
export type ToolRouter = (name: string, rawArguments: string) => Promise<unknown>

/**
 * Dispatches a tool call to its handler. Never throws: unknown tools, bad
 * JSON and handler failures come back as { error } for the model to see.
 */
export function createToolRouter(handlers: Partial<Record<string, ToolHandler>>): ToolRouter {
  return async (name, rawArguments) => {
    const handler = isToolName(name) ? handlers[name] : undefined
    if (!handler) return { error: 'unknown_tool', name }
    let args: unknown
    try {
      args = rawArguments.trim() ? JSON.parse(rawArguments) : {}
    } catch {
      return { error: 'bad_arguments' }
    }
    if (typeof args !== 'object' || args === null || Array.isArray(args)) return { error: 'bad_arguments' }
    try {
      return await handler(args as Record<string, unknown>)
    } catch {
      return { error: 'tool_failed' }
    }
  }
}

export interface TurnResult {
  reply: string
  /** Where the reply came from. Pre-checks and errors never reached (or failed at) the model. */
  kind: PrecheckKind | 'model' | 'step_limit' | 'error' | 'cancelled'
  /** Don't speak the reply aloud (a playback command already handled speech). */
  silent: boolean
  /** Tool calls run this turn, in order (for tests and debugging). */
  toolCalls: string[]
}

/**
 * One user turn. `history` is the visible chat so far (user/assistant text);
 * only its last MAX_HISTORY − 1 messages plus the new one are sent.
 */
export async function runAgentTurn({
  history,
  userText,
  relay,
  router,
  maxSteps = MAX_TOOL_STEPS,
  signal,
}: {
  history: ChatMessage[]
  userText: string
  relay: Relay
  router: ToolRouter
  maxSteps?: number
  /** Aborted when the user asks something new mid-turn: the turn ends as 'cancelled'. */
  signal?: AbortSignal
}): Promise<TurnResult> {
  const toolCalls: string[] = []
  const cancelled = (): TurnResult => ({ reply: '', kind: 'cancelled', silent: true, toolCalls })

  const safety = precheck(userText)
  if (safety) return { reply: safety.reply, kind: safety.kind, silent: false, toolCalls }

  const wire: WireMessage[] = [
    ...history.slice(-(MAX_HISTORY - 1)),
    { role: 'user', content: userText },
  ]
  let steps = 0
  let silent = false

  try {
    for (;;) {
      if (signal?.aborted) return cancelled()
      const message = await relay(wire, signal)
      if (signal?.aborted) return cancelled()
      const calls = (message.tool_calls ?? []).slice(0, MAX_CALLS_PER_STEP)
      if (calls.length === 0) {
        return { reply: message.content?.trim() || EMPTY_REPLY, kind: 'model', silent, toolCalls }
      }
      if (steps >= maxSteps) return { reply: STEP_LIMIT_REPLY, kind: 'step_limit', silent, toolCalls }
      steps++

      wire.push({ role: 'assistant', content: message.content ?? null, tool_calls: calls })
      for (const call of calls) {
        toolCalls.push(call.function.name)
        if (call.function.name === 'playback') silent = true
        const result = await router(call.function.name, call.function.arguments ?? '')
        wire.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result ?? null) })
      }
    }
  } catch (error) {
    if (signal?.aborted) return cancelled()
    return { reply: errorReply(error), kind: 'error', silent: false, toolCalls }
  }
}
