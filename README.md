# ClearMed ICF

Greek-language mobile web app: scan the barcode on a medicine's box, enter the prescribed dosage, and get an on-screen personalized guidance card built from the official Greek patient leaflet, adapted to the user's functioning profile (ICF).

**Status: working prototype.** Profile, barcode identification, medicine search, dosage and the guidance card (simple/detailed) work against a 20-medicine database. Read-aloud is still a stub (`handlers/stubs.ts`).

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
   | Left: Σάρωση | `#scan` | Live rear camera that reads the **barcode** on the box; also: type the code, photo of the barcode, demo code |
   | Right: Αρχική | `#home` (default) | Profile summary, the medicine (from the scan, or search), dosage form, and the guidance card once created |

3. **Settings** (`#settings`, gear icon): the only place the profile changes after first launch. Leaving without saving discards edits.

Swipes replace the history entry, so the back button doesn't step through them; opening Settings pushes one.

### Scanning identifies the medicine, by its barcode

The scan page does **not** read the leaflet or any printed instructions. It reads the barcode on the medicine's box to find out **which medicine and which package** it is, then looks that code up in the medicine database. The card's text comes from the database's copy of the official leaflet.

- Greek packs carry an EAN-13 starting with `280` (on the box and the authenticity strip). The database stores one per package: 73 of the 121 packages in the sample have one, and every one of the 20 medicines has at least one.
- GS1 DataMatrix codes are also accepted: the GTIN in `(01)` is converted to the 13-digit code (`features/medicines/barcode.ts`).
- Decoding: the browser's own `BarcodeDetector` where it supports EAN-13 (Chrome on Android), otherwise the [`barcode-detector`](https://github.com/Sec-ant/barcode-detector) WebAssembly reader (iPhone Safari, desktop), loaded only when the scan page first needs it and served by the app (`features/scan/barcodeDetector.ts`).
- A found code switches to the main page with that medicine and package selected, and asks the user to check it matches the box. An unknown code says so and keeps scanning.
- No camera, or permission refused: type the digits under the barcode, or pick a photo of it.

### How the guidance card is built

- **Schedule:** from the dosage form (times, dose, food, duration). This is the doctor's prescription as the user entered it; the app never proposes a dose.
- **What it is / how to take it:** sections 1 and 3 of the patient leaflet (ΦΟΧ) matching the package's form and strength. *Simple* shows the first few sentences, *detailed* more. Simple is the default when the profile has comprehension, attention or memory needs.
- **Red Safety Zone:** sentences from sections 2–4 that say "don't take it if…" or "contact your doctor at once". A keyword selection, labelled as not complete.
- **Whole leaflet:** folded at the bottom of the card, with the source and the CC BY credit.

The source splits leaflets into sections automatically and often attaches text to the wrong heading, so `features/medicines/leaflet.ts` re-splits each leaflet at the real numbered headings in its text (accent-insensitive, skipping the table of contents). Checked on every form and strength of the 20 medicines.

### How the profile is applied

`useApplyProfile` sets `data-text-scale` on `<html>` from the vision level (2 → 112.5%, 3 → 125%). Every size is in `rem`, so the whole app scales. Comprehension, attention or memory needs make the simple card the default.

## Structure

```
src/
  App.tsx                   onboarding until a profile exists, then home or settings
  types.ts
  routing/useRoute.ts       hash routing: navigate(), navigateBack(), useRoute()
  data/placeholders.ts      fixed Greek content: profile options, presets, form choices
  handlers/stubs.ts         features not built yet (read-aloud)
  components/
    layout/                 MobileShell (phone frame), TopBar, Disclaimer
    ui/                     Button, Panel, ChoiceChips, Icon (+ ui.css)
  features/
    onboarding/             OnboardingScreen (first launch)
    settings/               SettingsScreen
    profile/                profileStore (save/load/apply), ProfileEditor, PresetRow, NeedList, ProfileSummary
    home/                   HomeScreen (pager + tab bar), MainPage
    scan/                   ScanPage (barcode), useCamera, barcodeDetector
    medicines/              data layer: medicineStore (load), barcode (lookup), search,
                            leaflet (load, parse, re-split), format (labels), types
    medication/             MedicationPicker (search / selected medicine), RegimenForm, regimen
    guidance/               cardContent (leaflet → card text), CardToolbar, GuidanceCard, RedSafetyZone
  styles/
    fonts.css               font loading
    tokens.css              design tokens, safe-area insets, text scale
    base.css                reset + global rules
```

## Medicine data

`public/data/medicines/` holds 20 common medicines from [drugbase-gr](https://github.com/lighteternal/drugbase-gr) (CC BY 4.0, official ΕΟΦ/EMA data): catalog details, every package (form, strength, barcode, market status) and the full Greek leaflet per brand. See its [README](public/data/medicines/README.md). The app loads `medicines.json` (245 KB) when needed, and a leaflet file only when its medicine is chosen.

To change the list: clone drugbase-gr into `./drugbase-gr` (git-ignored, ~1 GB), edit `BRANDS` in `scripts/build-medicines.mjs`, run `node scripts/build-medicines.mjs`.

## Fonts and Greek

Atkinson Hyperlegible has **no Greek glyphs** (Google Fonts serves only its Latin subsets). It's loaded and listed first, so it sets Latin letters and digits. **Noto Sans** follows it in `--font-body` and supplies the Greek characters. To use a different Greek typeface, change `styles/fonts.css` and `--font-body` in `styles/tokens.css`.

## Accessibility baseline

- 18px base text (scaled up by the profile), 48px minimum touch targets, AA-contrast colours
- Swiping is never the only way: the tab bar switches pages (arrow keys work too), and the main page has a "Σάρωση" button
- The off-screen pager page is `inert`, so focus and screen readers stay on the visible one
- Focus moves to the Settings title on open, and to the card when it's created
- Visible focus ring, reduced-motion support, safe-area insets for notched phones
