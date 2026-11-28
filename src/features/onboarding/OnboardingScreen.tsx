import { useEffect, useRef, useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { Button } from '../../components/ui/Button'
import { ProfileEditor } from '../profile/ProfileEditor'
import { saveProfile } from '../profile/profileStore'
import { updateSettings } from '../settings/settingsStore'
import { navigate } from '../../routing/useRoute'
import type { Profile } from '../../types'
import './onboarding.css'

/**
 * First launch only: 1) the profile, built once (later changes go through
 * the Profile tab); 2) blind mode (voice assistant) or normal mode.
 */
export function OnboardingScreen() {
  const [draft, setDraft] = useState<Profile>({ needs: {} })
  const [step, setStep] = useState<'needs' | 'mode'>('needs')

  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (step === 'mode') headingRef.current?.focus()
  }, [step])

  function finish(blindMode: boolean) {
    updateSettings({ blindMode })
    saveProfile(draft)
    navigate(blindMode ? 'agent' : 'medicines', { replace: true })
  }

  if (step === 'mode') {
    return (
      <MobileShell
        key="mode"
        header={
          <TopBar title="Τρόπος λειτουργίας" onBack={() => setStep('needs')} headingRef={headingRef} />
        }
      >
        <div className="screen">
          <p className="screen__intro">
            Στη λειτουργία για τυφλούς, η εφαρμογή ανοίγει με φωνητικό βοηθό που σας μιλά και σας
            ακούει, ώστε να χρησιμοποιείτε τα φάρμακά σας χωρίς να βλέπετε την οθόνη.
          </p>
          <div className="mode-choice">
            <Button variant="primary" block className="mode-choice__button" onClick={() => finish(true)}>
              Λειτουργία για τυφλούς χρήστες (φωνητικός βοηθός)
            </Button>
            <Button variant="secondary" block className="mode-choice__button" onClick={() => finish(false)}>
              Κανονική λειτουργία
            </Button>
          </div>
          <p className="field-hint">Μπορείτε να το αλλάξετε αργότερα από το Προφίλ.</p>
        </div>
      </MobileShell>
    )
  }

  return (
    <MobileShell
      key="needs"
      header={<TopBar title="Καλώς ήρθατε" />}
      footer={
        <div className="bottom-bar">
          <Button variant="primary" block onClick={() => setStep('mode')}>
            Συνέχεια
          </Button>
        </div>
      }
    >
      <div className="screen">
        <p className="screen__intro">
          Πείτε μας τι σας δυσκολεύει, μία φορά. Η εφαρμογή θα προσαρμόζεται αυτόματα κάθε φορά
          που την ανοίγετε. Μπορείτε να το αλλάξετε αργότερα από το Προφίλ.
        </p>
        <ProfileEditor profile={draft} onChange={setDraft} />
        <Disclaimer />
      </div>
    </MobileShell>
  )
}
