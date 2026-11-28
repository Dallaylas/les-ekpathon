import { useEffect } from 'react'
import { OnboardingScreen } from './features/onboarding/OnboardingScreen'
import { HomeScreen } from './features/home/HomeScreen'
import { AddMedicineScreen } from './features/add/AddMedicineScreen'
import { MedicineDetailScreen } from './features/myMedicines/MedicineDetailScreen'
import { AgentScreen } from './features/agent/AgentScreen'
import { AssistantBubble } from './features/agent/AssistantBubble'
import { ProfileScreen } from './features/profile/ProfileScreen'
import { LeafletDemoScreen } from './features/guidance/LeafletDemoScreen'
import { isNormalModeThisSession } from './features/agent/session'
import { profileStore, useApplyProfile, useProfile } from './features/profile/profileStore'
import { settingsStore, useSettings } from './features/settings/settingsStore'
import { navigate, useRoute, type Route } from './routing/useRoute'
import type { Profile } from './types'

export default function App() {
  const profile = useProfile()
  const route = useRoute()
  const { assistantMode } = useSettings()

  // The saved profile applies to every screen, on every launch.
  useApplyProfile(profile)

  // On launch: blind mode opens the voice assistant, unless the user chose
  // normal mode earlier in this session (not persisted).
  useEffect(() => {
    if (profileStore.get() && settingsStore.get().assistantMode === 'blind' && !isNormalModeThisSession()) {
      navigate('agent', { replace: true })
    }
  }, [])

  // Low-vision mode: room under each screen's content so the bubble covers nothing.
  const bubble = Boolean(profile) && assistantMode === 'low-vision'
  useEffect(() => {
    const root = document.documentElement
    if (bubble) root.dataset.assistantBubble = ''
    else delete root.dataset.assistantBubble
  }, [bubble])

  // First launch: build the profile once.
  if (!profile) return <OnboardingScreen />

  return (
    <>
      <Screen route={route} profile={profile} />
      {/* Above the screens, so the conversation carries on across navigation. */}
      {bubble && <AssistantBubble hidden={route.id === 'agent'} />}
    </>
  )
}

function Screen({ route, profile }: { route: Route; profile: Profile }) {
  if (route.id === 'agent') return <AgentScreen />
  if (route.id === 'add') return <AddMedicineScreen />
  if (route.id === 'leaflet-demo' && route.param) {
    return <LeafletDemoScreen key={route.param} barcode={route.param} />
  }
  if (route.id === 'medicine' && route.param) {
    return <MedicineDetailScreen key={route.param} id={route.param} profile={profile} />
  }
  if (route.id === 'profile') return <ProfileScreen profile={profile} />
  return <HomeScreen />
}
