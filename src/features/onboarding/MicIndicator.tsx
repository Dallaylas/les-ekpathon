import type { ListenerState } from '../../lib/speech'
import { Icon } from '../../components/ui/Icon'
import { PHASE_LABEL, RETRY_LABEL } from '../agent/callState.ts'

interface MicIndicatorProps {
  state: ListenerState
  /** The app is speaking: the microphone waits so it does not hear itself. */
  speaking: boolean
  /** What the microphone is picking up right now (or picked up last). */
  heard: string
  blockedReason: string | null
  onRetry: () => void
}

/**
 * First launch, after "Ναι, θέλω": whether the microphone is really on, and
 * the words it is picking up, so the user can see they are being heard.
 */
export function MicIndicator({ state, speaking, heard, blockedReason, onRetry }: MicIndicatorProps) {
  const listening = state === 'listening' && !speaking
  const blocked = state === 'blocked'
  const label = listening ? 'Ακούω' : blocked ? PHASE_LABEL.blocked : speaking ? 'Μιλάω…' : PHASE_LABEL.starting

  return (
    <div className={`mic-indicator mic-indicator--${listening ? 'on' : blocked ? 'blocked' : 'starting'}`}>
      <p className="mic-indicator__state" role="status">
        <Icon name={listening ? 'mic' : 'micOff'} size={24} />
        <span>{label}</span>
      </p>
      {listening && heard && (
        // Not announced: a screen reader would talk over the user.
        <p className="mic-indicator__heard" aria-hidden="true">
          «{heard}»
        </p>
      )}
      {blocked && (
        <>
          {blockedReason && <p className="mic-indicator__reason">{blockedReason}</p>}
          <button type="button" className="btn btn--secondary" onClick={onRetry}>
            {RETRY_LABEL}
          </button>
        </>
      )}
    </div>
  )
}
