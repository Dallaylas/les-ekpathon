import type { ReactNode } from 'react'
import type { StepId } from '../../types'
import { Header } from './Header'
import { StepNav } from './StepNav'
import { Footer } from './Footer'
import './layout.css'

interface AppShellProps {
  currentStep: StepId
  children: ReactNode
}

export function AppShell({ currentStep, children }: AppShellProps) {
  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Μετάβαση στο περιεχόμενο
      </a>
      <Header />
      <StepNav currentStep={currentStep} />
      <main id="main" className="shell__main">
        {children}
      </main>
      <Footer />
    </div>
  )
}
