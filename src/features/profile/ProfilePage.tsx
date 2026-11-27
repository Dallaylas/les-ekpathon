import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Disclaimer } from '../../components/layout/Disclaimer'
import type { Profile } from '../../types'
import { AppSettingsPanel } from '../settings/AppSettingsPanel'
import { ProfileEditor } from './ProfileEditor'
import { profilesEqual, saveProfile } from './profileStore'

/**
 * Right tab: the functioning profile (set at first launch, changed only
 * here) and the app settings.
 */
export function ProfilePage({ profile }: { profile: Profile }) {
  const [draft, setDraft] = useState<Profile>(profile)
  const [savedNote, setSavedNote] = useState(false)
  const changed = !profilesEqual(draft, profile)

  function edit(next: Profile) {
    setDraft(next)
    setSavedNote(false)
  }

  function save() {
    saveProfile(draft)
    setSavedNote(true)
  }

  return (
    <div className="screen">
      <h2>Προφίλ λειτουργικότητας (ICF)</h2>
      <p className="screen__intro">
        Η εφαρμογή προσαρμόζεται σε αυτό κάθε φορά που την ανοίγετε: μέγεθος κειμένου και προβολή
        της κάρτας οδηγιών.
      </p>
      <ProfileEditor profile={draft} onChange={edit} />

      <div className="profile-save">
        <Button variant="primary" block onClick={save} disabled={!changed}>
          Αποθήκευση προφίλ
        </Button>
        <p className="field-hint" role="status">
          {savedNote ? 'Το προφίλ αποθηκεύτηκε.' : changed ? 'Έχετε αλλαγές που δεν αποθηκεύτηκαν.' : ''}
        </p>
      </div>

      <AppSettingsPanel />
      <Disclaimer />
    </div>
  )
}
