import type { Ref } from 'react'

interface WaveHeaderProps {
  title: string
  onBack: () => void
  /** What going back does, e.g. "Πίσω στην αρχική". */
  backLabel: string
  headingRef?: Ref<HTMLHeadingElement>
}

/** Header with a soft green wave background, a chevron back button and the title. */
export function WaveHeader({ title, onBack, backLabel, headingRef }: WaveHeaderProps) {
  return (
    <header className="wave-header">
      <svg className="wave-header__bg" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#EBF6E2" d="M0 0h400v70c-60 22-120 26-200 8S60 52 0 74z" />
        <path fill="#DCEFD0" d="M0 0h400v46c-70 18-140 18-210 4S70 32 0 52z" />
      </svg>
      <button type="button" className="wave-header__back" onClick={onBack} aria-label={backLabel}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <h1 ref={headingRef} tabIndex={-1} className="wave-header__title">
        {title}
      </h1>
    </header>
  )
}
