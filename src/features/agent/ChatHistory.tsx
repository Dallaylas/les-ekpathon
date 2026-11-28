import { useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { WaveHeader } from '../../components/layout/WaveHeader'
import { Button } from '../../components/ui/Button'
import { speaker } from '../../lib/speech'
import { chatStore, deleteAllChats, type Chat } from './chatStore'

const dateFormat = new Intl.DateTimeFormat('el-GR', { dateStyle: 'full', timeStyle: 'short' })

function chatTitle(chat: Chat): string {
  const first = chat.messages.find((m) => m.role === 'user')?.text ?? ''
  return first.length > 60 ? `${first.slice(0, 57)}…` : first
}

/** Conversations saved on this device: a list, one conversation, and "delete all". */
export function ChatHistory({ currentId, onClose }: { currentId: string; onClose: () => void }) {
  const chats = chatStore.use()
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const open = chats.find((c) => c.id === openId) ?? null

  if (open) {
    return (
      <MobileShell header={<WaveHeader title="Συνομιλία" onBack={() => setOpenId(null)} />}>
        <div className="chat-history">
          <p className="chat-history__date">{dateFormat.format(new Date(open.startedAt))}</p>
          <Button
            variant="secondary"
            block
            onClick={() =>
              speaker.speak(open.messages.map((m) => `${m.role === 'user' ? 'Εσείς' : 'Βοηθός'}: ${m.text}`).join(' '))
            }
          >
            Ανάγνωση φωναχτά
          </Button>
          <ol className="agent__log agent__log--static" aria-label="Συνομιλία">
            {open.messages.map((m, i) => (
              <li key={i} className={`agent-msg agent-msg--${m.role}${m.interrupted ? ' agent-msg--interrupted' : ''}`}>
                <span className="visually-hidden">{m.role === 'user' ? 'Εσείς: ' : 'Βοηθός: '}</span>
                {m.text}
                {m.interrupted && <span className="agent-msg__note"> (διακόπηκε)</span>}
              </li>
            ))}
          </ol>
        </div>
      </MobileShell>
    )
  }

  return (
    <MobileShell
      header={
        <WaveHeader
          title="Προηγούμενες συνομιλίες"
          onBack={() => {
            speaker.stop()
            onClose()
          }}
        />
      }
    >
      <div className="chat-history">
        <p className="agent-note">Οι συνομιλίες αποθηκεύονται μόνο σε αυτή τη συσκευή.</p>
        {chats.length === 0 ? (
          <p>Δεν υπάρχουν αποθηκευμένες συνομιλίες.</p>
        ) : (
          <ul className="chat-history__list">
            {chats.map((c) => (
              <li key={c.id}>
                <button type="button" className="chat-history__item" onClick={() => setOpenId(c.id)}>
                  <span className="chat-history__title">
                    {chatTitle(c)}
                    {c.id === currentId && ' (τρέχουσα)'}
                  </span>
                  <span className="chat-history__meta">
                    {dateFormat.format(new Date(c.startedAt))} · {c.messages.length} μηνύματα
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {chats.length > 0 &&
          (confirming ? (
            <div className="chat-history__confirm" role="alertdialog" aria-label="Επιβεβαίωση διαγραφής">
              <p>Να διαγραφούν όλες οι συνομιλίες από τη συσκευή;</p>
              <Button variant="primary" block onClick={() => {
                  deleteAllChats()
                  setConfirming(false)
                }}>
                Ναι, διαγραφή όλων
              </Button>
              <Button variant="secondary" block onClick={() => setConfirming(false)}>
                Άκυρο
              </Button>
            </div>
          ) : (
            <Button variant="ghost" block onClick={() => setConfirming(true)}>
              Διαγραφή όλων των συνομιλιών
            </Button>
          ))}
      </div>
    </MobileShell>
  )
}
