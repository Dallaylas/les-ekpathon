import { useId, type ReactNode, type Ref } from 'react'
import { WaveHeader, type WaveHeaderProps } from './WaveHeader'
import { registerOverlayHost } from './overlayHost'
import './layout.css'

export interface ScreenHeader extends WaveHeaderProps {
  title?: string
  headingRef?: Ref<HTMLHeadingElement>
}

interface MobileShellProps {
  /** Screen title and optional controls for the fixed app bar. */
  header?: ScreenHeader
  /** Optional bar pinned to the bottom (tab bar or main action). */
  footer?: ReactNode
  /** The body scrolls by default; pass false when a child handles its own scrolling. */
  scroll?: boolean
  /** Announce changes in the body politely to screen readers (aria-live). */
  live?: boolean
  /**
   * A decoration layer inside the frame (first launch: the essence orb):
   * painted over the header's background and under the body, the title and
   * the bottom bar. It must be aria-hidden and take no taps.
   */
  backdrop?: ReactNode
  children: ReactNode
}

/**
 * Phone-screen frame: fixed top bar, body, optional bottom bar. Full screen
 * on a phone; a centred phone-sized frame on wider screens.
 */
export function MobileShell({ header = {}, footer, scroll = true, live = false, backdrop, children }: MobileShellProps) {
  const { title, headingRef, ...controls } = header
  const titleId = useId()

  return (
    <div className={backdrop ? 'phone phone--backdrop' : 'phone'}>
      <a className="skip-link" href="#main">
        Μετάβαση στο περιεχόμενο
      </a>
      <WaveHeader {...controls} />
      {backdrop}
      {title && <h1 id={titleId} ref={headingRef} tabIndex={-1} className="phone__title">{title}</h1>}
      <div className="phone__middle">
        <main id="main" className={`phone__body${scroll ? ' phone__body--scroll' : ''}`} aria-labelledby={title ? titleId : undefined} aria-live={live ? 'polite' : undefined}>
          {children}
        </main>
        {/* Floating UI over the body, clear of both bars (see overlayHost.ts). */}
        <div className="phone__overlay" ref={registerOverlayHost} />
      </div>
      {footer}
    </div>
  )
}
