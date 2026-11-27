# ClearMed ICF

Greek-language web app that turns a medication leaflet and a prescribed regimen into an on-screen personalized guidance card.

**Status: skeleton.** Layout, routing, components and placeholder content only. No business logic, data fetching, scanning, calculations, text-to-speech or mode switching yet.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run lint
```

## Flow

Single page, three steps, hash-routed so the browser back button works:

| Step | URL | Contents |
|---|---|---|
| 1. Προφίλ | `#profile` | Preset buttons, ICF need list with 1/2/3 intensity per need |
| 2. Φάρμακο | `#medication` | Search, sample medications, scan options (camera / upload / demo), regimen form |
| 3. Κάρτα | `#card` | Mode switch, read-aloud, guidance card with Red Safety Zone |

## Structure

```
src/
  App.tsx                 step switch + focus management
  types.ts
  routing/                steps list + useStepRoute (hash routing)
  data/placeholders.ts    ALL placeholder content (Greek), in one place
  handlers/stubs.ts       ALL empty handlers: the map of where logic goes
  components/
    layout/               AppShell, Header, StepNav, Footer, StepActions
    ui/                   Button, Panel, ChoiceChips (+ ui.css)
  features/
    profile/              ProfileStep, PresetRow, NeedList
    medication/           MedicationStep, MedicationSearch, SampleMedicationList, ScanOptions, RegimenForm
    guidance/             GuidanceStep, CardToolbar, GuidanceCard, RedSafetyZone
  styles/
    fonts.css             font loading
    tokens.css            design tokens (CSS custom properties)
    base.css              reset + global rules
```

Form controls are native, uncontrolled inputs, so they show their selected state without React state. Each one calls a named no-op from `handlers/stubs.ts`.

## Fonts and Greek

Atkinson Hyperlegible has **no Greek glyphs** (Google Fonts serves only its Latin subsets). It's loaded and listed first, so it sets Latin letters and digits. **Noto Sans** follows it in `--font-body` and supplies the Greek characters. To use a different Greek typeface, change `styles/fonts.css` and `--font-body` in `styles/tokens.css`.

## Accessibility baseline

- 18px base text, 48px minimum touch targets, AA-contrast colours
- Skip link, labelled landmarks, `aria-current="step"` in the step nav
- Focus moves to the step heading on step change
- Visible focus ring, reduced-motion support
