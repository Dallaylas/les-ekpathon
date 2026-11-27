import { useEffect, useRef, useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { Button } from '../../components/ui/Button'
import { ProfileEditor } from '../profile/ProfileEditor'
import { saveProfile } from '../profile/profileStore'
import { navigateBack } from '../../routing/useRoute'
import type { Profile } from '../../types'

/** The only place the profile changes after first launch. Leaving without saving discards edits. */
export function SettingsScreen({ profile }: { profile: Profile }) {
  const [draft, setDraft] = useState<Profile>(profile)

  // Land screen-reader and keyboard focus on the screen title.
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])

  function save() {
    saveProfile(draft)
    navigateBack()
  }

  return (
    <MobileShell
      header={<TopBar title="Ρυθμίσεις" onBack={navigateBack} headingRef={headingRef} />}
      footer={
        <div className="bottom-bar">
          <Button variant="primary" block onClick={save}>
            Αποθήκευση προφίλ
          </Button>
        </div>
      }
    >
      <div className="screen">
        <h2>Προφίλ λειτουργικότητας (ICF)</h2>
        <p className="screen__intro">
          Οι αλλαγές εφαρμόζονται σε όλη την εφαρμογή μόλις πατήσετε «Αποθήκευση προφίλ».
        </p>
        <ProfileEditor profile={draft} onChange={setDraft} />
        <Disclaimer />
      </div>
    </MobileShell>
  )
}
