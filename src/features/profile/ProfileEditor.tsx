import { Panel } from '../../components/ui/Panel'
import type { Profile } from '../../types'
import { NeedList } from './NeedList'
import './profile.css'

interface ProfileEditorProps {
  profile: Profile
  onChange: (profile: Profile) => void
}

/** Edits a draft profile. Used by first-launch setup and by Settings. */
export function ProfileEditor({ profile, onChange }: ProfileEditorProps) {
  return (
    <Panel
      title="Ανάγκες χρήστη"
      description="Σημειώστε κάθε ανάγκη που ισχύει και επιλέξτε την ένταση."
    >
      <NeedList profile={profile} onChange={onChange} />
      <p className="profile-needs-note">
        <span aria-hidden="true">*</span>
        <span>Οι επιλογές σας βοηθούν την εφαρμογή να προσαρμόζει την προβολή και τον χειρισμό στις ανάγκες σας.</span>
      </p>
    </Panel>
  )
}
