import { Panel } from '../../components/ui/Panel'
import type { Profile } from '../../types'
import { NeedList } from './NeedList'
import { PresetRow } from './PresetRow'
import './profile.css'

interface ProfileEditorProps {
  profile: Profile
  onChange: (profile: Profile) => void
}

/** Edits a draft profile. Used by first-launch setup and by Settings. */
export function ProfileEditor({ profile, onChange }: ProfileEditorProps) {
  return (
    <>
      <Panel title="Γρήγορη επιλογή" description="Ξεκινήστε από ένα έτοιμο προφίλ.">
        <PresetRow profile={profile} onChange={onChange} />
      </Panel>
      <Panel
        title="Ανάγκες χρήστη"
        description="Σημειώστε κάθε ανάγκη που ισχύει και επιλέξτε την ένταση."
      >
        <NeedList profile={profile} onChange={onChange} />
      </Panel>
    </>
  )
}
