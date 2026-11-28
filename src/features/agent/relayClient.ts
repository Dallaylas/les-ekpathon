import type { ModelMessage, WireMessage } from './agent.ts'

/** Calls the /api/agent Vercel function, which forwards to the model. */
export async function callRelay(messages: WireMessage[]): Promise<ModelMessage> {
  const response = await fetch('/api/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
  })
  if (!response.ok) throw new Error(`relay ${response.status}`)
  const data = (await response.json()) as { message?: ModelMessage }
  if (!data.message) throw new Error('relay: no message')
  return data.message
}
