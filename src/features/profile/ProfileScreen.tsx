import { useEffect, useRef } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { navigateBack } from '../../routing/useRoute'
import type { Profile } from '../../types'
import { ProfilePage } from './ProfilePage'

/** Profile and settings, pushed from the top-right button on Home. */
export function ProfileScreen({ profile }: { profile: Profile }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])

  return (
    <MobileShell
      header={<TopBar title="Προφίλ και ρυθμίσεις" onBack={navigateBack} headingRef={headingRef} />}
    >
      <ProfilePage profile={profile} />
    </MobileShell>
  )
}
