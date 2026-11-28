import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { NEED_OPTIONS } from '../../data/placeholders'
import type { Profile } from '../../types'
import { AppSettingsPanel } from '../settings/AppSettingsPanel'
import { ProfileEditor } from './ProfileEditor'
import { profilesEqual, saveProfile } from './profileStore'

/**
 * Profile screen body: the functioning profile (set at first launch, changed only
 * here) and the app settings.
 */
export function ProfilePage({ profile }: { profile: Profile }) {
  const [editState, setEditState] = useState<{ base: Profile; draft: Profile } | null>(null)
  const [savedNote, setSavedNote] = useState(false)
  // The floating assistant can update vision while this form is open.
  // Only unsaved fields edited here take precedence over incoming profile changes.
  const draft: Profile = { needs: { ...profile.needs } }
  if (editState) {
    for (const { id } of NEED_OPTIONS) {
      const level = editState.draft.needs[id]
      if (level === editState.base.needs[id]) continue
      if (level === undefined) delete draft.needs[id]
      else draft.needs[id] = level
    }
  }
  const changed = !profilesEqual(draft, profile)

  function edit(next: Profile) {
    setEditState({ base: profile, draft: next })
    setSavedNote(false)
  }

  function save() {
    saveProfile(draft)
    setEditState(null)
    setSavedNote(true)
  }

  return (
    <div className="screen">
      <h2>Προφίλ λειτουργικότητας (ICF)</h2>
      <ProfileEditor profile={draft} onChange={edit} />

      <div className="profile-save">
        <Button variant="primary" block onClick={save} disabled={!changed}>
          Αποθήκευση προφίλ
        </Button>
        <p className="field-hint" role="status">
          {savedNote ? 'Το προφίλ αποθηκεύτηκε.' : changed ? 'Έχετε αλλαγές που δεν αποθηκεύτηκαν.' : ''}
        </p>
      </div>

      <p className="screen__intro">
        Η εφαρμογή προσαρμόζεται στο προφίλ σας κάθε φορά που την ανοίγετε.
      </p>
      <ul className="adapt-list">
        <li>
          <strong>Όραση:</strong> όλα μεγαλύτερα (κείμενο, κουμπιά, εικονίδια) και, στο 3, πιο
          έντονη αντίθεση.
        </li>
        <li>
          <strong>Λεπτή κινητικότητα:</strong> μεγαλύτερα κουμπιά με περισσότερο κενό ανάμεσα.
        </li>
        <li>
          <strong>Κατανόηση κειμένου:</strong> περισσότερο κενό ανάμεσα σε γραμμές και λέξεις, και
          απλή κάρτα.
        </li>
        <li>
          <strong>Προσοχή:</strong> ήρεμη οθόνη χωρίς κινήσεις, και απλή κάρτα.
        </li>
        <li>
          <strong>Μνήμη:</strong> απλή κάρτα.
        </li>
      </ul>
      <AppSettingsPanel />
      <Disclaimer />
    </div>
  )
}
