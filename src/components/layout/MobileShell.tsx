import type { ReactNode } from 'react'
import { registerOverlayHost } from './overlayHost'
import './layout.css'

interface MobileShellProps {
  /** Optional fixed top app bar. */
  header?: ReactNode
  /** Optional bar pinned to the bottom (tab bar or main action). */
  footer?: ReactNode
  /** The body scrolls by default; pass false when a child handles its own scrolling. */
  scroll?: boolean
  /** Announce changes in the body politely to screen readers (aria-live). */
  live?: boolean
  children: ReactNode
}

/**
 * Phone-screen frame: fixed top bar, body, optional bottom bar. Full screen
 * on a phone; a centred phone-sized frame on wider screens.
 */
export function MobileShell({ header, footer, scroll = true, live = false, children }: MobileShellProps) {
  return (
    <div className="phone">
      <a className="skip-link" href="#main">
        Μετάβαση στο περιεχόμενο
      </a>
      {header}
      <div className="phone__middle">
        <main id="main" className={`phone__body${scroll ? ' phone__body--scroll' : ''}`} aria-live={live ? 'polite' : undefined}>
          {children}
        </main>
        {/* Floating UI over the body, clear of both bars (see overlayHost.ts). */}
        <div className="phone__overlay" ref={registerOverlayHost} />
      </div>
      {footer}
    </div>
  )
}
