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
2. **Every launch: home**, with the saved profile applied automatically. Bottom bar:

   | Bottom bar | URL | Contents |
   |---|---|---|
   | Left: Τα φάρμακά μου | `#medicines` (default) | The medicines saved on this device. Tap one for its card |
   | Middle: ⊕ | `#add` | Add a medicine (below) |
   | Right: Προφίλ | `#profile` | The ICF profile editor (the only place it changes after setup) and the app settings |

   The two side tabs are pages side by side: swipe between them or tap. Swipes replace the history entry, so Back doesn't step through them.

3. **Add a medicine** (⊕), one screen with three steps:
   1. **Identify:** the camera opens and reads the barcode on the box. "Αναζήτηση με όνομα αντί για σάρωση" switches to search by name; typing the barcode digits, a photo of the barcode and a demo code also work.
   2. **Confirm** the medicine and pick its form and strength.
   3. **Questions:** the dosage (times, dose, food, duration: the card's schedule) and the placeholder questions in `MEDICINE_QUESTIONS` (`data/placeholders.ts`).

   **Save** stores it on the device with a copy of its database entry and the answers, and opens its card.

4. **A saved medicine** (`#medicine/<id>`): the guidance card, the answers, the date added, and "remove" (asks to confirm).

5. **App settings** (in Προφίλ): the card view on open (from the profile / simple / detailed), vibrate on scan, delete all data (back to first-launch setup), about and data credit.

Everything is stored only in the browser's `localStorage` on the device: `clearmed-icf.profile.v1`, `clearmed-icf.medicines.v1`, `clearmed-icf.settings.v1` (`lib/localStore.ts`).

### Scanning identifies the medicine, by its barcode

The scan page does **not** read the leaflet or any printed instructions. It reads the barcode on the medicine's box to find out **which medicine and which package** it is, then looks that code up in the medicine database. The card's text comes from the database's copy of the official leaflet.

- Greek packs carry an EAN-13 starting with `280` (on the box and the authenticity strip). The database stores one per package: 73 of the 121 packages in the sample have one, and every one of the 20 medicines has at least one.
- GS1 DataMatrix codes are also accepted: the GTIN in `(01)` is converted to the 13-digit code (`features/medicines/barcode.ts`).
- Decoding: the browser's own `BarcodeDetector` where it supports EAN-13 (Chrome on Android), otherwise the [`barcode-detector`](https://github.com/Sec-ant/barcode-detector) WebAssembly reader (iPhone Safari, desktop), loaded only when the scan page first needs it and served by the app (`features/scan/barcodeDetector.ts`).
- A found code moves on to the confirm step with that medicine and package selected, and asks the user to check it matches the box. An unknown code says so and keeps scanning.
- No camera, or permission refused: type the digits under the barcode, or pick a photo of it.

### How the guidance card is built

- **Schedule:** from the dosage form (times, dose, food, duration). This is the doctor's prescription as the user entered it; the app never proposes a dose.
- **What it is / how to take it:** sections 1 and 3 of the patient leaflet (ΦΟΧ) matching the package's form and strength. *Simple* shows the first few sentences, *detailed* more. The card opens in the view set in App settings; "from the profile" (default) means simple when the profile has comprehension, attention or memory needs.
- **Red Safety Zone:** sentences from sections 2–4 that say "don't take it if…" or "contact your doctor at once". A keyword selection, labelled as not complete.
- **Whole leaflet:** folded at the bottom of the card, with the source and the CC BY credit.

The source splits leaflets into sections automatically and often attaches text to the wrong heading, so `features/medicines/leaflet.ts` re-splits each leaflet at the real numbered headings in its text (accent-insensitive, skipping the table of contents). Checked on every form and strength of the 20 medicines.

### How the profile is applied

`useApplyProfile` sets `data-need-<need>="1|2|3"` on `<html>` for each need in the profile, and `styles/tokens.css` adapts the whole app to them:

| Need | Effect |
|---|---|
| Όραση (vision) | Root font size 112.5% / 125% / 137.5%. Every size (text, spacing, buttons, icons, bars) is in `rem`, so everything scales, not only text. Level 3 also raises contrast and thickens borders |
| Λεπτή κινητικότητα (dexterity) | Touch targets 52 / 56 / 64 px (at 100%) and more space between neighbouring controls (`--target-min`, `--tap-gap`) |
| Κατανόηση (comprehension) | Levels 2–3: more line height and word spacing. Simple card by default |
| Προσοχή (attention) | No transitions, animations, smooth scrolling or shadows (`lib/motion.ts` for JS). Simple card by default |
| Μνήμη (memory) | Simple card by default |

The simple-card default can be overridden in App settings. At vision 3 the "Τα φάρμακά μου" tab shows "Φάρμακα" so it fits; screen readers still hear the full label. New styles should use `rem` and the `--target-min` / `--tap-gap` tokens so they follow the profile.

## Colours

Light green. Filled elements (primary buttons, selected chips, the ⊕) use `--color-fill` `#9ccc65` with dark text `--color-on-fill` (9:1); white on light green would fail contrast. Text, icons, links and control borders on white use the darker `--color-primary` `#2e7d32` (5.1:1). Selected chips also show a ✓, so selection doesn't rely on colour.

## Structure

```
src/
  App.tsx                   onboarding until a profile exists, then the screen for the route
  types.ts
  routing/useRoute.ts       hash routing with a parameter: navigate(), navigateBack(), useRoute()
  lib/localStore.ts         a value saved in localStorage that components subscribe to
  data/placeholders.ts      fixed Greek content: profile options, presets, form choices,
                            MEDICINE_QUESTIONS (placeholder questions)
  handlers/stubs.ts         features not built yet (read-aloud)
  components/
    layout/                 MobileShell (phone frame), TopBar, Disclaimer
    ui/                     Button, Panel, ChoiceChips, Icon (+ ui.css)
  features/
    onboarding/             OnboardingScreen (first launch)
    home/                   HomeScreen: the two tab pages and the bottom bar with ⊕
    myMedicines/            savedMedicinesStore, MyMedicinesPage (list), MedicineDetailScreen (card)
    add/                    AddMedicineScreen (identify → confirm → questions → save),
                            MedicineQuestions, questions
    profile/                profileStore (save/load/apply), ProfilePage, ProfileEditor, PresetRow, NeedList
    settings/               settingsStore, AppSettingsPanel (in the Profile tab)
    scan/                   ScanPage (barcode), useCamera, barcodeDetector
    medicines/              data layer: medicineStore (load), barcode (lookup), search,
                            leaflet (load, parse, re-split), format (labels), types
    medication/             MedicationPicker (MedicationSearch, SelectedMedicine), RegimenFields, regimen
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

- 18px base text and 48px minimum touch targets at 100%, both scaled up by the profile; AA-contrast colours
- Swiping is never the only way: the bottom bar switches pages, and the active tab is marked with `aria-current="page"`
- The ⊕ button has the label "Προσθήκη φαρμάκου" and a visible "Προσθήκη" under it
- The camera is never the only way to add a medicine: search by name, typed barcode digits, photo
- The off-screen pager page is `inert`, so focus and screen readers stay on the visible one
- Focus moves to each screen's or step's title when it opens; deleting asks for confirmation inline
- Visible focus ring, reduced-motion support, safe-area insets for notched phones
