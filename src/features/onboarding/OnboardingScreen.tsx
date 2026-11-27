import { useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { Button } from '../../components/ui/Button'
import { ProfileEditor } from '../profile/ProfileEditor'
import { saveProfile } from '../profile/profileStore'
import { navigate } from '../../routing/useRoute'
import type { Profile } from '../../types'

/** First launch only: builds the profile once. Later changes go through Settings. */
export function OnboardingScreen() {
  const [draft, setDraft] = useState<Profile>({ needs: {} })

  function finish() {
    saveProfile(draft)
    navigate('medicines', { replace: true })
  }

  return (
    <MobileShell
      header={<TopBar title="Καλώς ήρθατε" />}
      footer={
        <div className="bottom-bar">
          <Button variant="primary" block onClick={finish}>
            Αποθήκευση και έναρξη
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
