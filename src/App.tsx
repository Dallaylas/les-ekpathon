import { useEffect, useLayoutEffect, useState } from 'react'
import { OnboardingScreen } from './features/onboarding/OnboardingScreen'
import { HomeScreen } from './features/home/HomeScreen'
import { AddMedicineScreen } from './features/add/AddMedicineScreen'
import { MedicineDetailScreen } from './features/myMedicines/MedicineDetailScreen'
import { AgentScreen } from './features/agent/AgentScreen'
import { AssistantBubble } from './features/agent/AssistantBubble'
import { BubbleScanScreen } from './features/scan/BubbleScanScreen'
import { ProfileScreen } from './features/profile/ProfileScreen'
import { findLeafletDemo } from './features/guidance/leafletDemo'
import { defaultReaderView, type ReaderViewId } from './features/guidance/readerView'
import { isNormalModeThisSession } from './features/agent/session'
import { profileStore, useApplyProfile, useProfile } from './features/profile/profileStore'
import { settingsStore, useSettings } from './features/settings/settingsStore'
import { contrastValue, dexterityLevel, rootAttributes } from './features/settings/settingsList'
import { applyHighContrastToDocument } from './lib/highContrast'
import { navigate, useRoute, type Route } from './routing/useRoute'
import type { Profile } from './types'

export default function App() {
  const profile = useProfile()
  const route = useRoute()
  const settings = useSettings()
  const { assistantMode } = settings
  const [onboardingContrast, setOnboardingContrast] = useState(false)

  // The saved profile applies to every screen, on every launch. Text size follows "Μέγεθος γραμμάτων"
  // (or the profile's suggestion); contrast follows the saved viewing preference.
  const attributes = rootAttributes(settings, profile)
  useApplyProfile(profile, {
    blind: assistantMode === 'blind',
    vision: attributes.needVision,
    textSize: attributes.textSize,
    // "Ευκολία χειρισμού": bigger touch targets once the switch is set.
    dexterity: dexterityLevel(settings, profile),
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

  // The instructions' view: the one chosen in Settings, else "Εύκολη ανάγνωση",
  // an existing high-contrast preference, or the profile's suggestion.
  const readerView: ReaderViewId | null = profile
    ? (settings.readerView ??
      (settings.easyRead
        ? 'easy-read'
        : settings.screenReader || assistantMode !== 'off'
          ? 'audio'
          : settings.highContrast
            ? 'enhanced-visibility'
            : defaultReaderView(profile)))
    : null
  const medicineId = route.id === 'medicine' ? route.param : null
  const medicineAssistant = assistantMode === 'blind' && medicineId !== null
  const routeKey = `${route.id}/${route.param ?? ''}`
  // The reading view only counts for contrast on a medicine screen.
  const screenView = route.id === 'medicine' ? readerView : null

  // High contrast: one value, one writer (applyHighContrastToDocument), for the screen on view.
  // An explicit preference takes precedence over the automatic view.
  // First launch: the "Υψηλή αντίθεση" row applies at once, so the user sees it.
  const highContrast = profile ? contrastValue(settings, profile, screenView) : onboardingContrast || settings.highContrast === true
  useLayoutEffect(() => {
    applyHighContrastToDocument(highContrast)
  }, [highContrast])
  useLayoutEffect(() => () => applyHighContrastToDocument(false), [])

  // First launch: build the profile once.
  if (!profile || !readerView) return <OnboardingScreen onHighContrastChange={setOnboardingContrast} />

  return (
    <>
      <Screen key={routeKey} route={route} profile={profile} readerView={readerView} />
      {/* Above the screens, so the conversation carries on across navigation. */}
      {/* Hidden on the full-page assistant and on the full scan page it opened. */}
      {(bubble || medicineAssistant) && (
        <AssistantBubble hidden={route.id === 'agent' || route.id === 'scan'} medicineId={medicineId} style={medicineAssistant ? 'full' : 'short'} />
      )}
    </>
  )
}

function Screen({
  route,
  profile,
  readerView,
}: {
  route: Route
  profile: Profile
  /** The instructions' reading view (chosen in Settings, or the default). */
  readerView: ReaderViewId
}) {
  if (route.id === 'agent') return <AgentScreen />
  if (route.id === 'scan') return <BubbleScanScreen />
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
