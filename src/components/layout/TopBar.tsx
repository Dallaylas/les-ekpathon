import type { ReactNode, Ref } from 'react'
import { Icon } from '../ui/Icon'

interface TopBarProps {
  /** Screen title. Without onBack, the app name and logo show instead. */
  title?: string
  onBack?: () => void
  /** Controls at the right end, e.g. the settings button. */
  actions?: ReactNode
  /** The title heading, so a screen can move focus to it. */
  headingRef?: Ref<HTMLHeadingElement>
}

export function TopBar({ title, onBack, actions, headingRef }: TopBarProps) {
  return (
    <header className="top-bar">
      {onBack ? (
        <button type="button" className="icon-button" onClick={onBack} aria-label="Πίσω">
          <Icon name="back" size={28} />
        </button>
      ) : (
        <span className="top-bar__logo" aria-hidden="true">
          +
        </span>
      )}
      <h1 ref={headingRef} tabIndex={-1} className="top-bar__title">
        {title ?? 'ClearMed ICF'}
      </h1>
      {actions && <div className="top-bar__actions">{actions}</div>}
    </header>
  )
}
