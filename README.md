# ClearMed ICF

Greek-language mobile web app that turns a medication leaflet and a prescribed regimen into an on-screen personalized guidance card, adapted to the user's functioning profile (ICF).

**Status: skeleton.** Layout, navigation, the saved profile and the live camera work. Scanning, medication search, card generation, text-to-speech and mode switching are stubs.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run lint
```

The camera needs HTTPS or `localhost`. To test on a phone, deploy (Vercel) or use an HTTPS tunnel.

## Flow

Built for phones: full screen on a phone, a centred phone frame on wider screens.

1. **First launch: profile setup** (`OnboardingScreen`). The user picks a preset and/or ticks needs with intensity 1–3, then saves. The profile is stored on the device (`localStorage`) and is not asked for again.
2. **Every launch: home**, with the saved profile applied automatically. Two pages side by side; swipe between them or use the bottom tab bar:

   | Page | URL | Contents |
   |---|---|---|
   | Left: Σάρωση | `#scan` | Live rear camera with a leaflet frame, shutter, upload (photo/PDF), demo |
   | Right: Αρχική | `#home` (default) | Profile summary, medication search and samples, dosage form, and the guidance card once created |

3. **Settings** (`#settings`, gear icon): the only place the profile changes after first launch. Leaving without saving discards edits.

Swipes replace the history entry, so the back button doesn't step through them; opening Settings pushes one.

### How the profile is applied

`useApplyProfile` sets `data-text-scale` on `<html>` from the vision level (2 → 112.5%, 3 → 125%). Every size is in `rem`, so the whole app scales. The other needs are stored and shown, ready for the card logic.

## Structure

```
src/
  App.tsx                   onboarding until a profile exists, then home or settings
  types.ts
  routing/useRoute.ts       hash routing: navigate(), navigateBack(), useRoute()
  data/placeholders.ts      ALL placeholder content (Greek), incl. preset profiles
  handlers/stubs.ts         ALL empty handlers: the map of where logic goes
  components/
    layout/                 MobileShell (phone frame), TopBar, Disclaimer
    ui/                     Button, Panel, ChoiceChips, Icon (+ ui.css)
  features/
    onboarding/             OnboardingScreen (first launch)
    settings/               SettingsScreen
    profile/                profileStore (save/load/apply), ProfileEditor, PresetRow, NeedList, ProfileSummary
    home/                   HomeScreen (pager + tab bar), MainPage
    scan/                   ScanPage, useCamera
    medication/             MedicationSearch, SampleMedicationList, RegimenForm
    guidance/               CardToolbar, GuidanceCard, RedSafetyZone
  styles/
    fonts.css               font loading
    tokens.css              design tokens, safe-area insets, text scale
    base.css                reset + global rules
```

## Medicine data

`public/data/medicines/` holds 20 common medicines from [drugbase-gr](https://github.com/lighteternal/drugbase-gr) (CC BY 4.0, official ΕΟΦ/EMA data): catalog details, every package (form, strength, barcode, market status) and the full Greek leaflet per brand. See its [README](public/data/medicines/README.md). The app doesn't read it yet.

To change the list: clone drugbase-gr into `./drugbase-gr` (git-ignored, ~1 GB), edit `BRANDS` in `scripts/build-medicines.mjs`, run `node scripts/build-medicines.mjs`.

## Fonts and Greek

Atkinson Hyperlegible has **no Greek glyphs** (Google Fonts serves only its Latin subsets). It's loaded and listed first, so it sets Latin letters and digits. **Noto Sans** follows it in `--font-body` and supplies the Greek characters. To use a different Greek typeface, change `styles/fonts.css` and `--font-body` in `styles/tokens.css`.

## Accessibility baseline

- 18px base text (scaled up by the profile), 48px minimum touch targets, AA-contrast colours
- Swiping is never the only way: the tab bar switches pages (arrow keys work too), and the main page has a "Σάρωση" button
- The off-screen pager page is `inert`, so focus and screen readers stay on the visible one
- Focus moves to the Settings title on open, and to the card when it's created
- Visible focus ring, reduced-motion support, safe-area insets for notched phones
