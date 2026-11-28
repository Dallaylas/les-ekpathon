import { RelayError, type ModelMessage, type WireMessage } from './agent.ts'

/** "full": complete spoken answers (blind page). "short": brief answers that point to the screen (bubble). */
export type ReplyStyle = 'full' | 'short'

/**
 * Calls the /api/agent Vercel function, which forwards to the model. Besides
 * the messages, only the reply style is sent: no profile, no settings.
 */
export async function callRelay(
  messages: WireMessage[],
  signal?: AbortSignal,
  style: ReplyStyle = 'full',
  doFetch: typeof fetch = fetch,
): Promise<ModelMessage> {
  const response = await doFetch('/api/agent', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, style }),
  })
  if (!response.ok) throw new RelayError(response.status)
  const data = (await response.json()) as { message?: ModelMessage }
  if (!data.message) throw new RelayError(502)
  return data.message
}
