import { createLocalStore } from '../../lib/localStore'

// Voice assistant conversations, saved on this device only (localStorage).
// They are never sent anywhere: each request to the model still carries only
// the current conversation's last few messages.

export interface ChatEntry {
  role: 'user' | 'assistant'
  text: string
  /** Shown and spoken but never sent to the model (tool notices, pre-check replies, interrupted questions). */
  local?: boolean
  /** A question the user cut off by asking something new. */
  interrupted?: boolean
}

export interface Chat {
  id: string
  /** ISO time of the first message. */
  startedAt: string
  messages: ChatEntry[]
}

/** Older conversations are dropped beyond this. */
export const MAX_CHATS = 30
/** Messages kept per conversation (the newest). */
export const MAX_MESSAGES_PER_CHAT = 200

function parseEntry(data: unknown): ChatEntry | null {
  if (typeof data !== 'object' || data === null) return null
  const { role, text, local, interrupted } = data as Record<string, unknown>
  if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string') return null
  return { role, text, ...(local === true ? { local } : {}), ...(interrupted === true ? { interrupted } : {}) }
}

function parse(data: unknown): Chat[] | null {
  if (!Array.isArray(data)) return null
  const chats: Chat[] = []
  for (const item of data) {
    if (typeof item !== 'object' || item === null) continue
    const { id, startedAt, messages } = item as Record<string, unknown>
    if (typeof id !== 'string' || typeof startedAt !== 'string' || !Array.isArray(messages)) continue
    const entries = messages.map(parseEntry).filter((m): m is ChatEntry => m !== null)
    if (entries.length) chats.push({ id, startedAt, messages: entries })
  }
  return chats
}

export const chatStore = createLocalStore<Chat[]>('clearmed-icf.chats.v1', parse, [])

/** Saves a conversation (newest first). Conversations with no user message are not kept. */
export function saveChat(chat: Chat) {
  const others = chatStore.get().filter((c) => c.id !== chat.id)
  if (!chat.messages.some((m) => m.role === 'user')) {
    if (others.length !== chatStore.get().length) chatStore.set(others)
    return
  }
  const trimmed = { ...chat, messages: chat.messages.slice(-MAX_MESSAGES_PER_CHAT) }
  chatStore.set([trimmed, ...others].slice(0, MAX_CHATS))
}

export function deleteAllChats() {
  chatStore.clear()
}

export function newChatId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
