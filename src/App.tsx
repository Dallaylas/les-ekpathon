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
import { contrastValue, rootAttributes } from './features/settings/settingsList'
import { applyHighContrastToDocument } from './lib/highContrast'
import { navigate, useRoute, type Route } from './routing/useRoute'
import type { Profile } from './types'

export default function App() {
  const profile = useProfile()
  const route = useRoute()
  const settings = useSettings()
  const { assistantMode } = settings
  /** The reading view picked on a medicine screen, with the route it belongs to. */
  const [medicineView, setMedicineView] = useState<{ route: string; view: ReaderViewId } | null>(null)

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

  // The instructions' view: "Εύκολη ανάγνωση", then "Υψηλή αντίθεση", otherwise the profile's suggestion.
  const readerView: ReaderViewId | null = profile
    ? settings.easyRead
      ? 'easy-read'
      : settings.highContrast
        ? 'enhanced-visibility'
        : defaultReaderView(profile)
    : null
  // A medicine screen's own view choice counts only on the route where it was made.
  const routeKey = `${route.id}/${route.param ?? ''}`
  const chosenView = medicineView?.route === routeKey ? medicineView.view : null
  const screenView = route.id === 'medicine' ? (chosenView ?? readerView) : null

  // High contrast: one value, one writer (applyHighContrastToDocument), for the screen on view.
  // The switch, once set, always wins over the view (contrastValue).
  const highContrast = profile ? contrastValue(settings, profile, screenView) : false
  useLayoutEffect(() => {
    applyHighContrastToDocument(highContrast)
  }, [highContrast])
  useLayoutEffect(() => () => applyHighContrastToDocument(false), [])

  // First launch: build the profile once.
  if (!profile || !readerView) return <OnboardingScreen />

  return (
    <>
      <Screen
        key={routeKey}
        route={route}
        profile={profile}
        view={screenView ?? readerView}
        hasChosenView={chosenView !== null}
        onViewChange={(view) => setMedicineView(view ? { route: routeKey, view } : null)}
      />
      {/* Above the screens, so the conversation carries on across navigation. */}
      {bubble && <AssistantBubble hidden={route.id === 'agent'} />}
    </>
  )
}

function Screen({
  route,
  profile,
  view,
  hasChosenView,
  onViewChange,
}: {
  route: Route
  profile: Profile
  /** The medicine screen's reading view (its own choice, or the default). */
  view: ReaderViewId
  hasChosenView: boolean
  onViewChange: (view: ReaderViewId | null) => void
}) {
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
        view={view}
        onViewChange={onViewChange}
        focusPicker={hasChosenView}
      />
    )
  }
  if (route.id === 'profile') return <ProfileScreen profile={profile} />
  return <HomeScreen />
}
