/** Screens reachable by URL hash. Onboarding is not a route: it shows until a profile exists. */
export type RouteId = 'medicines' | 'profile' | 'add' | 'medicine' | 'leaflet-demo' | 'agent'

/** The two tab pages, left to right (the add button sits between them). */
export type HomePageId = Extract<RouteId, 'medicines' | 'profile'>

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
