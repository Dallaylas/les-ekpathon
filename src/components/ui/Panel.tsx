import { useId, type ReactNode } from 'react'
import './ui.css'

interface PanelProps {
  title: string
  description?: string
  children: ReactNode
}

/** A titled section of a step, rendered as a white card. */
export function Panel({ title, description, children }: PanelProps) {
  const headingId = useId()
  return (
    <section className="panel" aria-labelledby={headingId}>
      <header className="panel__header">
        <h2 id={headingId} className="panel__title">
          {title}
        </h2>
        {description && <p className="panel__description">{description}</p>}
      </header>
      {children}
    </section>
  )
}
