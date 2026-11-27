import { OnboardingScreen } from './features/onboarding/OnboardingScreen'
import { HomeScreen } from './features/home/HomeScreen'
import { AddMedicineScreen } from './features/add/AddMedicineScreen'
import { MedicineDetailScreen } from './features/myMedicines/MedicineDetailScreen'
import { useApplyProfile, useProfile } from './features/profile/profileStore'
import { useRoute } from './routing/useRoute'

export default function App() {
  const profile = useProfile()
  const route = useRoute()

  // The saved profile applies to every screen, on every launch.
  useApplyProfile(profile)

  // First launch: build the profile once.
  if (!profile) return <OnboardingScreen />

  if (route.id === 'add') return <AddMedicineScreen />
  if (route.id === 'medicine' && route.param) {
    return <MedicineDetailScreen key={route.param} id={route.param} profile={profile} />
  }
  return <HomeScreen profile={profile} page={route.id === 'profile' ? 'profile' : 'medicines'} />
}
