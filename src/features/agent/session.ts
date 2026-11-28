// Session-only state for blind mode. A module variable, deliberately NOT
// persisted: reloading or reopening the app starts a new session, so blind
// mode opens the voice assistant again.

let normalModeThisSession = false

/** The user pressed "Κανονική λειτουργία" in this session. */
export function isNormalModeThisSession(): boolean {
  return normalModeThisSession
}

export function chooseNormalModeThisSession() {
  normalModeThisSession = true
}
