import type { ReactNode } from 'react'

/** Back / forward buttons at the bottom of a step. */
export function StepActions({ children }: { children: ReactNode }) {
  return <div className="step-actions">{children}</div>
}
