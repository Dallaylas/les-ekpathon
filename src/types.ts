/** Screens reachable by URL hash. Onboarding is not a route: it shows until a profile exists. */
export type RouteId = 'scan' | 'home' | 'settings'

/** The two pages of the home pager, left to right. */
export type HomePageId = Extract<RouteId, 'scan' | 'home'>

export interface Option {
  id: string
  label: string
}

export type NeedId = 'vision' | 'hearing' | 'comprehension' | 'memory' | 'attention' | 'dexterity'

export type Intensity = 1 | 2 | 3

export interface NeedOption {
  id: NeedId
  label: string
  description: string
}

/** The user's functioning profile (ICF). A need is present only if it has an intensity. */
export interface Profile {
  needs: Partial<Record<NeedId, Intensity>>
}

export interface Preset extends Option {
  profile: Profile
}

export interface SampleMedication {
  id: string
  name: string
  strength: string
  form: string
}
