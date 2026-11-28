import { useId, type ReactNode, type Ref } from 'react'

interface WaveHeaderProps {
  title: string
  /** Shows a chevron back button. */
  onBack?: () => void
  /** What going back does, e.g. "Πίσω στην αρχική". */
  backLabel?: string
  backRef?: Ref<HTMLButtonElement>
  /** Controls at the right end, e.g. the Profile button. */
  actions?: ReactNode
  /** Shows the Medor wordmark in place of the screen heading. */
  branded?: boolean
  headingRef?: Ref<HTMLHeadingElement>
}

/** Header with soft green waves and an accent line (no flat bar, no grey divider). */
export function WaveHeader({ title, onBack, backLabel = 'Πίσω', backRef, actions, branded, headingRef }: WaveHeaderProps) {
  const gradientId = useId()

  return (
    <header className={branded ? 'wave-header wave-header--branded' : 'wave-header'}>
      <svg className="wave-header__bg" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-upper-start, #C9E6B8)" />
            <stop offset="100%" stopColor="var(--wave-upper-end, #E7F4DE)" />
          </linearGradient>
          <linearGradient id={`${gradientId}-lower`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-lower-start, #E1F0D6)" />
            <stop offset="100%" stopColor="var(--wave-lower-end, #EDF7E6)" />
          </linearGradient>
        </defs>
        <path fill={`url(#${gradientId}-lower)`} d="M0 0h400v80c-60 20-120 22-200 6S60 62 0 84z" />
        <path fill={`url(#${gradientId})`} d="M0 0h400v56c-70 18-140 18-210 4S70 42 0 62z" />
        <path className="wave-header__outline" fill="none" stroke="var(--wave-stroke, #8CC665)" strokeWidth="2.5" d="M0 84c60-22 120-14 200 2s140 14 200-6" />
      </svg>
      {onBack && (
        <button ref={backRef} type="button" className="wave-header__back" onClick={onBack} aria-label={backLabel}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      {branded ? (
        <div className="wave-header__title wave-header__brand">
          <span className="wave-header__logo">
            <img src={`${import.meta.env.BASE_URL}medor-wordmark.png`} alt={title} lang="en" width="1375" height="768" />
          </span>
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
