import { NEED_OPTIONS } from '../../data/placeholders'
import { navigate } from '../../routing/useRoute'
import type { Profile } from '../../types'

/** One-line view of the active profile on the main page, with a way to change it. */
export function ProfileSummary({ profile }: { profile: Profile }) {
  const active = NEED_OPTIONS.filter((need) => profile.needs[need.id])

  return (
    <div className="profile-summary">
      <div className="profile-summary__text">
        <span className="profile-summary__label">Το προφίλ σας</span>
        <span>
          {active.length === 0
            ? 'Χωρίς ειδικές ανάγκες'
            : active.map((need) => `${need.label} ${profile.needs[need.id]}`).join(' · ')}
        </span>
      </div>
      <button type="button" className="text-button" onClick={() => navigate('settings')}>
        Αλλαγή
      </button>
    </div>
  )
}
