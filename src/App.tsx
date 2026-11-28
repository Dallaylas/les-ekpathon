import { useEffect, useLayoutEffect, useState } from 'react'
import { OnboardingScreen } from './features/onboarding/OnboardingScreen'
import { HomeScreen } from './features/home/HomeScreen'
import { AddMedicineScreen } from './features/add/AddMedicineScreen'
import { MedicineDetailScreen } from './features/myMedicines/MedicineDetailScreen'
import { AgentScreen } from './features/agent/AgentScreen'
import { AssistantBubble } from './features/agent/AssistantBubble'
import { ProfileScreen } from './features/profile/ProfileScreen'
import { findLeafletDemo } from './features/guidance/leafletDemo'
import { defaultReaderView, type ReaderViewId } from './features/guidance/readerView'
import { isNormalModeThisSession } from './features/agent/session'
import { profileStore, useApplyProfile, useProfile } from './features/profile/profileStore'
import { settingsStore, useSettings } from './features/settings/settingsStore'
import { applyHighContrastToDocument } from './lib/highContrast'
import { navigate, useRoute, type Route } from './routing/useRoute'
import type { Profile } from './types'

export default function App() {
  const profile = useProfile()
  const route = useRoute()
  const { assistantMode } = useSettings()
  const [viewOverride, setViewOverride] = useState<ReaderViewId | null>(null)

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

  const readerView = viewOverride ?? defaultReaderView(profile)

  return (
    <>
      <Screen
        key={`${route.id}/${route.param ?? ''}`}
        route={route}
        profile={profile}
        readerView={readerView}
        viewOverride={viewOverride}
        onViewChange={setViewOverride}
      />
      {/* Above the screens, so the conversation carries on across navigation. */}
      {bubble && <AssistantBubble hidden={route.id === 'agent'} />}
    </>
  )
}

function Screen({
  route,
  profile,
  readerView,
  viewOverride,
  onViewChange,
}: {
  route: Route
  profile: Profile
  readerView: ReaderViewId
  viewOverride: ReaderViewId | null
  onViewChange: (view: ReaderViewId | null) => void
}) {
  const [medicineView, setMedicineView] = useState<ReaderViewId | null>(null)
  const highContrast = (medicineView ?? readerView) === 'enhanced-visibility'

  useLayoutEffect(() => {
    applyHighContrastToDocument(highContrast)
    return () => applyHighContrastToDocument(false)
  }, [highContrast])

  if (route.id === 'agent') return <AgentScreen />
  if (route.id === 'add') return <AddMedicineScreen />
  if (route.id === 'leaflet-demo' && route.param) {
    return <AddMedicineScreen key={route.param} initialSelection={findLeafletDemo(route.param)} />
  }
  if (route.id === 'medicine' && route.param) {
    return (
      <MedicineDetailScreen
        id={route.param}
        profile={profile}
        view={medicineView ?? readerView}
        onViewChange={setMedicineView}
        focusPicker={medicineView !== null}
      />
    )
  }
  if (route.id === 'profile') return <ProfileScreen profile={profile} />
  return (
    <HomeScreen
      view={readerView}
      isAutomatic={viewOverride === null}
      hasProfileNeeds={Object.keys(profile.needs).length > 0}
      onViewChange={onViewChange}
    />
  )
}
