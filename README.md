# VoiceBill (BoloBill)

**A voice-first billing web app for local Indian kirana & retail shopkeepers**, built for the Sarvam Year-End Hackathon.

Speak an order naturally in **Telugu, Hindi, English, or code-mixed Hinglish/Tenglish** — get a clean itemized ₹ receipt, editable live totals, and a spoken voice readout in seconds.

---

## Problem Statement

Local Indian kirana shopkeepers juggle dozens of customers during peak hours while handling mixed-language requests (*"2 kg Sona Masoori biyyam, half liter oil, 1 packet milk"*). Typing item names into traditional POS apps slows them down, increases errors, and locks out less tech-savvy shop owners.

## Solution

**BoloBill** turns any smartphone or laptop browser into a zero-onboarding voice billing counter:

1. **Tap or Hold the Mic** and speak items naturally in any Indian language mix.
2. **Instant Itemized Receipt** matched against the store's `catalog.json` (with editable quantities and amber-highlighted inputs for items not yet in the price list).
3. **Spoken Bill Total** read aloud in Telugu (`te-IN`), English (`en-IN`), or Hindi (`hi-IN`).
4. **One-Tap Finish** — Replay Voice Total (re-speaks live after any edit or language switch), Print Bill (`window.print()` receipt layout), or start a New Bill.

---

## Sarvam AI Products Used

All endpoints use the `api-subscription-key` header and follow verified documentation from [docs.sarvam.ai](https://docs.sarvam.ai):

| Pipeline Stage | Product | Model | Verified Endpoint | Role in BoloBill |
| :--- | :--- | :--- | :--- | :--- |
| **1. Speech-to-Text** | **Saaras** | `saaras:v4` | `POST https://api.sarvam.ai/speech-to-text` | Auto-detects spoken language (`language_code: "unknown"`) in `codemix` mode so Telugu/Hindi/English item names stay crisp and numbers normalize cleanly. |
| **2. Structured Extraction** | **Sarvam 105B** | `sarvam-105b` | `POST https://api.sarvam.ai/v2/chat/completions` | Matches transcript against `catalog.json` aliases, converts fractions (`half kg` → `0.5 kg`, `1 dozen` → `12`), flags unknown items with `price_missing: true`, and returns strict JSON (`reasoning_effort: null`, `response_format: json_object`). |
| **3. Text-to-Speech** | **Bulbul** | `bulbul:v3` | `POST https://api.sarvam.ai/text-to-speech` | Synthesizes natural spoken totals (`language_code`: `te-IN` / `en-IN` / `hi-IN`, speaker: `shubh`) returned as base64 WAV audio. |

> **Deterministic math guarantee:** After `sarvam-105b` returns JSON, the Express backend verifies catalog prices, recomputes `line_total = qty × unit_price` and `grand_total`, and constructs `summary_speech` from the verified total so spoken audio always matches the receipt.

---

## Project Structure

```text
Voicebill/
├── .gitignore                 # Ignores .env, node_modules, and dist
├── README.md
├── server/                    # Node.js + Express backend (ESM)
│   ├── .env.example           # SARVAM_API_KEY & optional model overrides
│   ├── catalog.json           # 28 kirana items with ₹ prices & TE/HI/EN aliases
│   ├── src/
│   │   ├── index.js           # Express routes: /api/health, /api/catalog, /api/voice-bill, /api/tts
│   │   ├── sarvam.js          # Verified Saaras v4, Sarvam 105B, Bulbul v3 client
│   │   └── billUtils.js       # Prompt builder, JSON parser, math & speech helpers
│   └── tests/
│       ├── api.test.js        # Mocked end-to-end API contract tests
│       └── billUtils.test.js  # Unit tests for parsing, math & speech output
└── client/                    # React + Vite + Tailwind CSS frontend
    └── src/
        ├── App.jsx            # Single-screen receipt & audio controller
        ├── components/
        │   ├── Header.jsx         # BoloBill wordmark + Telugu/English/Hindi toggle
        │   ├── MicButton.jsx      # Tap-or-hold MediaRecorder control (28s auto-stop)
        │   ├── ReceiptTable.jsx   # Editable receipt table with live ₹ totals
        │   └── CatalogDrawer.jsx  # Collapsible searchable store price list
        └── utils/format.js    # INR formatting, timer, math & base64 audio helper
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js 20+** (tested with Node 26)
- A **Sarvam AI API key** from [dashboard.sarvam.ai](https://dashboard.sarvam.ai)

### 1. Configure Backend Environment
```bash
cd server
cp .env.example .env
# Edit .env and paste your real SARVAM_API_KEY
npm install
npm run dev
```
The API server starts on `http://localhost:5000`.

*(Windows PowerShell: use `Copy-Item .env.example .env` instead of `cp`.)*

### 2. Start Frontend
In a second terminal:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies all `/api/*` requests to `http://localhost:5000`.

### 3. Run Automated Tests & Build Check
```bash
# Backend unit + mocked Sarvam API contract tests
cd server
npm test

# Frontend production build check
cd ../client
npm run build
```

---

## Hackathon Demo Flow

1. **English order:** Tap the mic and say *"2 kg Sona Masoori rice, half liter sunflower oil, 1 packet milk"*. Watch the transcript pill appear, itemized rows calculate automatically, and Bulbul read the total aloud.
2. **Code-mixed Telugu / Hindi order:** Switch the header toggle to **తెలుగు** (or **हिन्दी**) and say *"రెండు కిలోల బియ్యం, ఒక ప్యాకెట్ పాలు"* or *"do kilo pyaaz, 6 ande"*. Verify native readout audio.
3. **Unknown item (`price_missing`):** Say *"1 packet Maggi"* (intentionally not in `catalog.json`). Notice the amber **Add price** prompt, enter `14`, and watch the **Grand Total** recalculate live.
4. **Edit & Replay:** Tap `+` / `-` on any row or switch the TTS language toggle, then press **Replay Voice Total** to hear the updated bill via `POST /api/tts`.
5. **Print & Reset:** Click **Print Bill** for a clean receipt view (`@media print`) or **New Bill** for the next customer.
6. **Browse Price List:** Expand **View Store Price List** at the bottom to inspect or search all 28 catalog items.

---

## Security Notes

- Your `SARVAM_API_KEY` stays strictly on the backend (`/server/.env`) and is never exposed to the browser or client bundle.
- Root `.gitignore` strictly excludes `.env`, `.env.*`, `node_modules/`, and `dist/`.
