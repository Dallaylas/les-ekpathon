import { useEffect, useState } from 'react'
import { OnboardingScreen } from './features/onboarding/OnboardingScreen'
import { HomeScreen } from './features/home/HomeScreen'
import { AddMedicineScreen } from './features/add/AddMedicineScreen'
import { MedicineDetailScreen } from './features/myMedicines/MedicineDetailScreen'
import { AgentScreen } from './features/agent/AgentScreen'
import { ProfileScreen } from './features/profile/ProfileScreen'
import { findLeafletDemo } from './features/guidance/leafletDemo'
import { defaultReaderView, type ReaderViewId } from './features/guidance/readerView'
import { isNormalModeThisSession } from './features/agent/session'
import { profileStore, useApplyProfile, useProfile } from './features/profile/profileStore'
import { settingsStore } from './features/settings/settingsStore'
import { navigate, useRoute } from './routing/useRoute'

export default function App() {
  const profile = useProfile()
  const route = useRoute()
  const [viewOverride, setViewOverride] = useState<ReaderViewId | null>(null)

  // The saved profile applies to every screen, on every launch.
  useApplyProfile(profile)

  // On launch: blind mode opens the voice assistant, unless the user chose
  // normal mode earlier in this session (not persisted).
  useEffect(() => {
    if (profileStore.get() && settingsStore.get().blindMode && !isNormalModeThisSession()) {
      navigate('agent', { replace: true })
    }
  }, [])

  // First launch: build the profile once.
  if (!profile) return <OnboardingScreen />

  const readerView = viewOverride ?? defaultReaderView(profile)

  if (route.id === 'agent') return <AgentScreen />
  if (route.id === 'add') return <AddMedicineScreen />
  if (route.id === 'leaflet-demo' && route.param) {
    return <AddMedicineScreen key={route.param} initialSelection={findLeafletDemo(route.param)} />
  }
  if (route.id === 'medicine' && route.param) {
    return <MedicineDetailScreen key={route.param} id={route.param} profile={profile} readerView={readerView} />
  }
  if (route.id === 'profile') return <ProfileScreen profile={profile} />
  return (
    <HomeScreen
      view={readerView}
      isAutomatic={viewOverride === null}
      hasProfileNeeds={Object.keys(profile.needs).length > 0}
      onViewChange={setViewOverride}
    />
  )
}
