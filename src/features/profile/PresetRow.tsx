import { Button } from '../../components/ui/Button'
import { PRESETS } from '../../data/placeholders'
import type { Profile } from '../../types'
import { profilesEqual } from './profileStore'

interface PresetRowProps {
  profile: Profile
  onChange: (profile: Profile) => void
}

export function PresetRow({ profile, onChange }: PresetRowProps) {
  return (
    <div className="preset-row">
      {PRESETS.map((preset) => (
        <Button
          key={preset.id}
          aria-pressed={profilesEqual(profile, preset.profile)}
          onClick={() => onChange({ needs: { ...preset.profile.needs } })}
        >
          {preset.label}
        </Button>
      ))}
    </div>
  )
}
