import { OnboardingScreen } from './features/onboarding/OnboardingScreen'
import { SettingsScreen } from './features/settings/SettingsScreen'
import { HomeScreen } from './features/home/HomeScreen'
import { useApplyProfile, useProfile } from './features/profile/profileStore'
import { useRoute } from './routing/useRoute'

export default function App() {
  const profile = useProfile()
  const route = useRoute()

  // The saved profile applies to every screen, on every launch.
  useApplyProfile(profile)

  // First launch: build the profile once.
  if (!profile) return <OnboardingScreen />

  if (route === 'settings') return <SettingsScreen profile={profile} />

  return <HomeScreen profile={profile} page={route} />
}
