import { useId, type ReactNode, type Ref } from 'react'

interface WaveHeaderProps {
  title: string
  /** Shows a chevron back button. */
  onBack?: () => void
  /** What going back does, e.g. "Πίσω στην αρχική". */
  backLabel?: string
  /** Controls at the right end, e.g. the Profile button. */
  actions?: ReactNode
  /** Logo for a brand label in place of the screen heading. */
  brandLogo?: string
  headingRef?: Ref<HTMLHeadingElement>
}

/** Header with soft green waves and an accent line (no flat bar, no grey divider). */
export function WaveHeader({ title, onBack, backLabel = 'Πίσω', actions, brandLogo, headingRef }: WaveHeaderProps) {
  const gradientId = useId()

  return (
    <header className="wave-header">
      <svg className="wave-header__bg" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#C9E6B8" />
            <stop offset="100%" stopColor="#E7F4DE" />
          </linearGradient>
          <linearGradient id={`${gradientId}-lower`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E1F0D6" />
            <stop offset="100%" stopColor="#EDF7E6" />
          </linearGradient>
        </defs>
        <path fill={`url(#${gradientId}-lower)`} d="M0 0h400v80c-60 20-120 22-200 6S60 62 0 84z" />
        <path fill={`url(#${gradientId})`} d="M0 0h400v56c-70 18-140 18-210 4S70 42 0 62z" />
        <path className="wave-header__outline" fill="none" stroke="#8CC665" strokeWidth="2.5" d="M0 84c60-22 120-14 200 2s140 14 200-6" />
      </svg>
      {onBack && (
        <button type="button" className="wave-header__back" onClick={onBack} aria-label={backLabel} data-voice-id="back" data-voice-label="Πίσω">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      {brandLogo ? (
        <div className="wave-header__title wave-header__brand">
          <img src={brandLogo} alt="" width="32" height="32" />
          <span lang="en">{title}</span>
        </div>
      ) : (
        <h1 ref={headingRef} tabIndex={-1} className="wave-header__title">
          {title}
        </h1>
      )}
      {actions && <div className="wave-header__actions">{actions}</div>}
    </header>
  )
}
