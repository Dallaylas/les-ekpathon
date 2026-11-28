# ClearMed ICF

Greek-language mobile web app: scan the barcode on a medicine's box, enter the prescribed dosage, and get an on-screen personalized guidance card built from the official Greek patient leaflet, adapted to the user's functioning profile (ICF).

**Status: working prototype.** Profile, barcode identification, medicine search, dosage, guidance cards, and a Greek voice assistant work against a 24-medicine database.

## Run

```bash
npm install
npm run dev      # http://localhost:5173 (everything except the voice assistant's model)
vercel dev       # app + the /api/agent function, reading .env (see "Voice assistant")
npm run build    # type-check + production build
npm run lint
npm test         # node:test suite in tests/
```

The camera and the microphone need HTTPS or `localhost`. To test on a phone, deploy (Vercel) or use an HTTPS tunnel.

## Flow

Built for phones: full screen on a phone, a centred phone frame on wider screens.

1. **First launch: profile setup** (`OnboardingScreen`). The user selects any applicable needs and their intensity from 1 to 3. The app saves the profile on the device in `localStorage`.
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

- Greek packs carry an EAN-13 starting with `280` (on the box and the authenticity strip). In the sample, 77 of 131 package records have a barcode.
- GS1 DataMatrix codes are also accepted: the GTIN in `(01)` is converted to the 13-digit code (`features/medicines/barcode.ts`).
- Decoding: the browser's own `BarcodeDetector` where it supports EAN-13 (Chrome on Android), otherwise the [`barcode-detector`](https://github.com/Sec-ant/barcode-detector) WebAssembly reader (iPhone Safari, desktop), loaded only when the scan page first needs it and served by the app (`features/scan/barcodeDetector.ts`).
- A found code moves on to the confirm step with that medicine and package selected, and asks the user to check it matches the box. An unknown code says so and keeps scanning.
- No camera, or permission refused: type the digits under the barcode, or pick a photo of it.

### How the guidance card is built

- **Schedule:** from the dosage form (times, dose, food, duration). This is the doctor's prescription as the user entered it; the app never proposes a dose.
- **What it is / how to take it:** sections 1 and 3 of the patient leaflet (ΦΟΧ) matching the package's form and strength. *Simple* shows the first few sentences, *detailed* more. The card opens in the view set in App settings; "from the profile" (default) means simple when the profile has comprehension, attention or memory needs.
- **Red Safety Zone:** sentences from sections 2–4 that say "don't take it if…" or "contact your doctor at once". A keyword selection, labelled as not complete.
- **Whole leaflet:** folded at the bottom of the card, with the source and the CC BY credit.

The source splits leaflets into sections automatically and often attaches text to the wrong heading, so `features/medicines/leaflet.ts` re-splits each leaflet at the real numbered headings in its text (accent-insensitive, skipping the table of contents). Concerta 18 mg uses the illustrated guide, and the other catalog strengths use their standard guidance cards.

### How the profile is applied

`useApplyProfile` sets `data-need-<need>="1|2|3"` on `<html>` for each need in the profile, and `styles/tokens.css` adapts the whole app to them:

| Need | Effect |
|---|---|
| Όραση (vision) | Root font size 112.5% / 125% / 137.5%. Every size (text, spacing, buttons, icons, bars) is in `rem`, so everything scales, not only text. Level 3 also raises contrast and thickens borders |
| Λεπτή κινητικότητα (dexterity) | Touch targets 52 / 56 / 64 px (at 100%) and more space between neighbouring controls (`--target-min`, `--tap-gap`) |
| Κατανόηση (comprehension) | Levels 2–3: more line height and word spacing. Simple card by default |
| Προσοχή (attention) | Disables transitions, animations and smooth scrolling (`lib/motion.ts` for JS). Simple card by default |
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
  data/placeholders.ts      fixed Greek content: profile options, form choices,
                            MEDICINE_QUESTIONS (placeholder questions)
  lib/speech.ts             Greek speech in (recognition) and out (synthesis, reply queue)
  lib/motion.ts             reduced-motion check (system setting or attention need)
  components/
    layout/                 MobileShell (phone frame), TopBar, Disclaimer
    ui/                     Button, Panel, ChoiceChips, Icon (+ ui.css)
  features/
    onboarding/             OnboardingScreen (first launch: needs, then blind or normal mode)
    agent/                  voice assistant: AgentScreen (call), ChatHistory, chatStore, agent (loop, router),
                            safety (pre-checks), echo, tools, leafletQa, toolNames, relayClient, session, messages
    home/                   HomeScreen: the two tab pages and the bottom bar with ⊕
    myMedicines/            savedMedicinesStore, MyMedicinesPage (list), MedicineDetailScreen (card)
    add/                    AddMedicineScreen (identify → confirm → questions → save),
                            MedicineQuestions, questions
    profile/                profileStore (save/load/apply), ProfilePage, ProfileEditor, NeedList
    settings/               settingsStore, AppSettingsPanel (in the Profile tab)
    scan/                   ScanPage (barcode), useCamera, barcodeDetector
    medicines/              data layer: medicineStore (load), barcode (lookup), search,
                            leaflet (load, parse, re-split), text (pure helpers), format, types
api/agent.js                Vercel function: validates the chat and relays it to Gemini
tests/                      node:test tests and agent-cases.md
    medication/             MedicationPicker (MedicationSearch, SelectedMedicine), RegimenFields, regimen
    guidance/               cardContent (leaflet → card text), CardToolbar, GuidanceCard, RedSafetyZone
  styles/
    fonts.css               font loading
    tokens.css              design tokens, safe-area insets, text scale
    base.css                reset + global rules
```

## Voice assistant

**Turning it on.** First launch asks whether the user wants voice help. The user can choose full-screen help, a floating assistant for low vision, or continue without voice help. The needs form follows for all three choices. The `assistantMode` setting can be changed in Προφίλ → Ρυθμίσεις εφαρμογής. Profiles saved with `blindMode` still open in the corresponding mode.

**What happens on launch.** With blind mode on, the app opens `#agent` (with replace) when it loads. The "Κανονική λειτουργία" button at the top of the assistant opens the normal app for the rest of the session. That choice isn't saved (`features/agent/session.ts`), so the next launch opens the assistant again. `#agent` can always be reached through the address too.

**The screen** (`features/agent/AgentScreen.tsx`) works like a phone call, in the style of Gemini Live:
- The microphone opens with the screen and stays open. A question is sent after about 1.3 s of silence, with no button.
- Talking over a reply stops the speech at once. A new question asked while the previous one is still being answered cancels it (its request is aborted) and the old question is marked "(διακόπηκε)".
- A large status circle and a `role="status"` line say what is happening: listening, hearing you, thinking, speaking, muted, call ended. A caption shows the words being heard, or the reply.
- The bottom controls provide mute, typing, and confirmation buttons when a change is pending.
- The written transcript is folded under "Κείμενο συνομιλίας" (`role="log"`, `aria-live="polite"`).
- The disclaimer and greeting are shown and spoken at the start. If a browser blocks speech until the first tap, an "Ενεργοποίηση φωνής" button appears.
- If the microphone is refused or speech recognition is missing, a Greek message says so and the text box opens.
- **Echo.** With the mic always open it can hear the assistant's own voice. Heard text that mostly repeats the reply spoken in the last 1.5 s is ignored (`echo.ts`), on top of the browser's own echo cancellation. With a loud phone speaker, headphones work best.

**Saved conversations** (`chatStore.ts`, `ChatHistory.tsx`): every conversation is saved on the device in `clearmed-icf.chats.v1` (the newest 30, up to 200 messages each). Conversations with no question aren't kept. The clock button in the top bar lists them with their date; each one can be read or read aloud, and "Διαγραφή όλων των συνομιλιών" deletes them after asking. Saved conversations are never sent to the model: each request still carries only the current conversation's last 10 messages.

**Speech** (`lib/speech.ts`):
- Input uses the Web Speech API (`el-GR`), continuous with partial results (`createCallListener`). It reopens when the browser ends a session, and stops for good if the mic is refused.
- Output uses `speechSynthesis` with a Greek voice if the device has one, at rate 0.95.
- Replies are queued sentence by sentence, so repeat, stop and next work.
- The card's "Ανάγνωση φωναχτά" button uses the same speaker.

**How a turn works** (`features/agent/agent.ts`):
1. **Local safety checks, before any model call** (`safety.ts`). Emergency words (breathing, fainting, heavy bleeding, seizures, poisoning, suicide, overdose) get a fixed reply: call 112. Dose questions (how many pills, double dose, stopping, changing the dose) get a fixed reply: ask a doctor or pharmacist. Neither reaches the server, then or in later requests.
2. Otherwise, the last 10 chat messages go to `/api/agent`. The disclaimer, greeting and tool notices are never sent, and neither is the profile.
3. The model may call tools, which run in the browser (`tools.ts`), with at most 6 rounds per turn (list → sections 1 and 3 → a follow-up read fits with room to spare):

| Tool | What it does |
|---|---|
| `list_my_medicines()` | Saved medicines: id, brand, strength, form |
| `add_medicine(candidate_id?, package_id?)` | Opens the scanner or uses a search result. When a name has several strengths or forms, the user chooses the package. The assistant confirms the package and any stated schedule before saving |
| `search_medicine(name)` | Up to 5 database matches, so the user can pick one by voice. The pick is then added with `add_medicine(candidate_id)`. The model never supplies a barcode |
| `set_schedule`, `remove_medicine` | Confirmed changes to a saved entry. Schedules can include the exact times and frequency the user provides |
| `get_settings`, `update_settings` | Read or change card mode, vibration, voice help and text size. Disabling or switching voice help and removing a vision need require confirmation |
| `read_section(medicine_id, section 1–7, from?)` | The leaflet section for that package: about 1,200 characters, always ending at the end of a sentence (`sentenceChunkEnd` in `medicines/text.ts`), plus `more` and `next_from` |
| `ask_leaflet(medicine_id, question)` | Up to 5 leaflet sentences with section numbers, matched by keyword stems with accents ignored (`leafletQa.ts`), or `not_covered_by_leaflet` |
| `playback(command)` | Repeat, stop or next for the spoken reply |

**The model relay** (`api/agent.js`, a Vercel Node function using plain `fetch` and no packages):
- Accepts POST only, and rejects bodies over 64 KB.
- Validates messages: `user`, `assistant` (text, or tool calls to known tools only) and `tool`. At most 10 chat messages and 6 tool rounds. `system` messages are refused.
- Adds the system prompt and tool list, both kept on the server, then calls Gemini's OpenAI-compatible endpoint.
- Returns only the model's `content` and `tool_calls`.
- The system prompt says: explain only the leaflet text received, never give or change dosing, say "δεν το αναφέρει το φύλλο οδηγιών" when the leaflet doesn't cover it, and refer anything else to a pharmacist or doctor. Two answer rules: for a general question about a saved medicine, read sections 1 and 3 at once and speak a summary of each (at most 3 short sentences each) before offering more, without asking which section; for "how to take", speak the main steps of section 3, not just its opening line.

### Configuration

| Variable | Where it's set | Value |
|---|---|---|
| `GEMINI_API_KEY` | Vercel → Project → Settings → Environment Variables. Locally, in `.env` | A key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` | Same places | A model id from Google AI Studio. Recommended, and tested end to end: `gemini-flash-lite-latest` |

Both are server-only. Never give them a `VITE_` prefix, or they would be built into the page. `.env.example` is the template, and every other `.env*` file is git-ignored.

- **Which model.** Use `gemini-flash-lite-latest`. It's an alias that Google keeps pointing at its current Flash-Lite model, so it doesn't retire, though its behaviour can change when Google updates it. Measured in November 2026, with tool calls and Greek answers working:

  | Model | Time per call |
  |---|---|
  | `gemini-flash-lite-latest` | 0.5–1 s |
  | `gemini-flash-latest` | about 40 s, too slow |
  | `gemini-2.5-flash` | no longer offered to new users |

  To list the models your key can use, call `GET https://generativelanguage.googleapis.com/v1beta/models` with the header `x-goog-api-key`.
- **Slow model.** The relay stops waiting after 25 seconds and answers 504 `model_timeout`; the assistant says it took too long.
- **Rate limits.** On the free tier, Google limits how many calls you can make per minute, and one question can take 2–4 calls. When the limit is hit, the relay answers 429 and the assistant asks the user to wait a minute.
- **Thought signatures.** Gemini attaches `extra_content.google.thought_signature` to tool calls and rejects the next step without it. The relay keeps it (up to 4 KB), and the browser sends tool calls back unchanged. Don't strip it.
- **Timeout.** `vercel.json` gives the function 30 seconds, and the relay gives up on the model at 25, so it can still send a clear answer.
- **Check the model id.** It isn't hard-coded because Google retires models over time. If `GEMINI_MODEL` is missing, `/api/agent` answers 500 with a clear message. If the model has been retired, calls fail with `model_error`. Check the id in Google AI Studio before deploying, and again whenever the assistant stops answering.
- **Free tier and privacy.** On Google's free tier, prompts may be used to improve Google's products. Use test data only: no real patients' questions or medicine lists.
- **Locally:** install the Vercel CLI (`npm i -g vercel`), run `vercel link` once, put the two variables in `.env`, then run `vercel dev`. `npm run dev` has no `/api`, so the assistant says it isn't available.
- **After changing them in Vercel:** redeploy, because environment variables apply to new deployments only.

### Tests

`npm test` runs Node's built-in test runner, with no extra framework. Node 24 runs the `.ts` tests directly, which is why the modules they import use explicit `.ts` import paths. The tests cover:
- the emergency and dose pre-checks;
- the tool router (unknown tool, bad arguments);
- the 4-step limit and the last-10 history window;
- `ask_leaflet` returning `not_covered_by_leaflet`;
- the relay's method, size limit, validation, missing model and response trimming, with `fetch` mocked.

`tests/agent-cases.md` lists 15 Greek questions to check by hand against a real model.

## Medicine data

`public/data/medicines/` holds 24 medicines from [drugbase-gr](https://github.com/lighteternal/drugbase-gr) (CC BY 4.0, official ΕΟΦ/EMA data), including catalog details, package records and Greek leaflets. See the [catalog README](public/data/medicines/README.md). The app loads the catalog on demand and fetches individual leaflets when opened.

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
