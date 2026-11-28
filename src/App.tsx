import { useEffect, useLayoutEffect } from 'react'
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
import { rootAttributes } from './features/settings/settingsList'
import { applyHighContrastToDocument } from './lib/highContrast'
import { navigate, useRoute, type Route } from './routing/useRoute'
import type { Profile } from './types'

export default function App() {
  const profile = useProfile()
  const route = useRoute()
  const settings = useSettings()
  const { assistantMode } = settings

  // The saved profile applies to every screen, on every launch. Text size and contrast follow the
  // "Μεγάλα γράμματα" / "Υψηλή αντίθεση" switches once set; until then the profile (none in blind mode).
  const attributes = rootAttributes(settings, profile)
  useApplyProfile(profile, {
    blind: assistantMode === 'blind',
    vision: attributes.needVision,
    largeText: attributes.largeText,
  })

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

  const readerView = settings.readerView ?? (settings.easyRead
    ? 'easy-read'
    : settings.highContrast
      ? 'enhanced-visibility'
      : defaultReaderView(profile))

  return (
    <>
      <Screen
        key={`${route.id}/${route.param ?? ''}`}
        route={route}
        profile={profile}
        readerView={readerView}
        contrastSetting={attributes.highContrast}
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
  contrastSetting,
}: {
  route: Route
  profile: Profile
  readerView: ReaderViewId
  /** The "Υψηλή αντίθεση" switch (or the profile, until the switch is set). */
  contrastSetting: boolean
}) {
  const highContrast = contrastSetting || readerView === 'enhanced-visibility'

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
    return <MedicineDetailScreen id={route.param} profile={profile} view={readerView} />
  }
  if (route.id === 'profile') return <ProfileScreen profile={profile} readerView={readerView} />
  return <HomeScreen />
}
