# UI & App Completion Spec (Sarvam.ai Aesthetic)

## 1. Visual & Typographic Direction
- **Theme:** Warm editorial light mode inspired by `sarvam.ai`:
  - Background: `#FAF8F5` (warm ivory)
  - Surface / Cards: `#FFFFFF` with `1px solid #E6E1D6` borders and soft `12px` radius
  - Primary Ink: `#141413`
  - Secondary Ink: `#57534E`
  - Accent: `#D95D24` (warm saffron/terracotta) for primary actions, `#0F766E` (deep teal) for voice/live states, `#DC2626` for P0 emergencies
- **Typography (Google Fonts):**
  - Display Headings: `Instrument Serif` (editorial, high-contrast)
  - UI & Body: `Plus Jakarta Sans`
  - Reference IDs & Telemetry: `JetBrains Mono`

## 2. Functional Scope
1. **Top Navigation:** Brand mark, Property selector (`Grand Pilot Hotel`), live health pills (`Core API`, `Voice AI`, `Temporal`), and quick link to Temporal UI.
2. **AI Receptionist Console (Left/Top):**
   - Live **Voice Mic** button (Sarvam STT → `sarvam-105b-conversations` → Policy Layer → Sarvam TTS) with recording state indicator.
   - Natural Hinglish/English text input + quick-test chips (`Room 305 Towels`, `Room 412 AC`, `P0 Fire Emergency`).
   - Structured AI response card showing: Transcript, Emergency status, Policy decision, and Reference ID.
3. **Live Operations Queue (Right/Bottom):**
   - Filter tabs: `All`, `P0 Critical`, `Assigned / Open`, `Completed`.
   - Clean, scannable table with Priority badge, Category, Room/Location, Description, Status, and one-tap **Accept** / **Complete** buttons.

## 3. Backend Completion
- Wire `sarvam-105b-conversations` into `services/voice-ai/app/runtime.py` (`CascadedRuntime`) so it is the primary LLM when `SARVAM_API_KEY` is present.
