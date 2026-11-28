import { useState, useSyncExternalStore } from 'react'
import { formatEntry, type Trace } from '../../lib/debugTrace'

const SHOWN = 30

/** Copies text; falls back to a hidden textarea where the Clipboard API is missing (older phones, http). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}

/**
 * Testing only (?debug=1): the last 30 trace entries, plain text and
 * scrollable, with "Αντιγραφή" for the whole log. Not shown otherwise.
 */
export function DebugPanel({ trace }: { trace: Trace }) {
  const version = useSyncExternalStore(trace.subscribe, trace.version)
  const [copied, setCopied] = useState<'' | 'ok' | 'failed'>('')
  const lines = trace.entries().slice(-SHOWN).map(formatEntry).join('\n')

  return (
    <section className="debug-panel" aria-label="Debug trace" data-version={version}>
      <div className="debug-panel__head">
        <span>debug · {trace.entries().length}</span>
        <button
          type="button"
          className="btn btn--secondary debug-panel__copy"
          onClick={async () => setCopied((await copyText(trace.text())) ? 'ok' : 'failed')}
        >
          Αντιγραφή
        </button>
        {copied && <span role="status">{copied === 'ok' ? '✓' : '✗'}</span>}
      </div>
      <pre className="debug-panel__log">{lines}</pre>
    </section>
  )
}
