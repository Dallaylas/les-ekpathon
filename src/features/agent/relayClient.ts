import { RelayError, type ModelMessage, type WireMessage } from './agent.ts'

/** Calls the /api/agent Vercel function, which forwards to the model. */
export async function callRelay(messages: WireMessage[], signal?: AbortSignal): Promise<ModelMessage> {
  const response = await fetch('/api/agent', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
  })
  if (!response.ok) throw new RelayError(response.status)
  const data = (await response.json()) as { message?: ModelMessage }
  if (!data.message) throw new RelayError(502)
  return data.message
}
