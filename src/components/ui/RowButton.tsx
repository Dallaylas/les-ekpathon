import type { ReactNode } from 'react'
import './rowButton.css'

export function RowButton({ icon, title, onClick, children, className, pressed, voice }: {
  icon?: ReactNode
  title: string
  onClick: () => void
  children?: ReactNode
  className?: string
  pressed?: boolean
  /** Voice control (screen actions): its id and short label; destructive ones ask first. */
  voice?: { id: string; label?: string; destructive?: boolean }
}) {
  return (
    <button
      type="button"
      className={className ? `row-button ${className}` : 'row-button'}
      aria-pressed={pressed}
      data-voice-id={voice?.id}
      data-voice-label={voice ? (voice.label ?? title) : undefined}
      data-voice-destructive={voice?.destructive ? '' : undefined}
      onClick={onClick}
    >
      <span className="row-button__content">
        {icon && <span className="row-button__icon">{icon}</span>}
        <span className="row-button__text">
          <span className="row-button__label">{title}</span>
          {children}
        </span>
        {pressed === undefined ? (
          <svg className="row-button__chevron" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        ) : (
          <span className="row-button__indicator" aria-hidden="true">{pressed ? '✓' : ''}</span>
        )}
      </span>
    </button>
  )
}
