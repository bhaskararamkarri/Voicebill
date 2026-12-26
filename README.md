# VoiceBill

**A voice-first billing web app for local Indian kirana & retail shopkeepers**, built for the Sarvam Year-End Hackathon.

Speak an order naturally for **any duration** in **10 Indian languages + English** (or code-mixed speech) — get an instant itemized ₹ receipt, live price-card scanning, translated receipts, spoken totals, dynamic UPI QR payment, 1-click WhatsApp sharing, and daily sales tracking.

---

## Problem Statement

Local Indian kirana shopkeepers juggle dozens of customers during peak hours while handling mixed-language requests (*"2 kg Sona Masoori biyyam, half liter oil, 1 packet Maggi"*) and handwritten wholesale price lists. Typing item names into traditional POS apps slows them down, increases errors, and locks out less tech-savvy shop owners.

## Solution

**VoiceBill** turns any smartphone or laptop browser into a zero-onboarding voice billing counter:

1. **Unlimited Voice Recording** — tap or hold the mic and speak for as long as needed (seamless 25s background chunking keeps every request under Sarvam Saaras REST's 30s limit with live growing transcripts).
2. **Instant Itemized Receipt** — matches catalog prices (plus your scanned rate-card prices!), handles quantity-less Telugu/Hindi/English lists (`qty: 1`), and keeps every unlisted item with amber **Add price** inputs.
3. **10 Indian Languages + English** — spoken Bulbul v3 totals and Mayura receipt translation across **English (`en-IN`)**, **Telugu (`te-IN`)**, **Hindi (`hi-IN`)**, **Tamil (`ta-IN`)**, **Kannada (`kn-IN`)**, **Malayalam (`ml-IN`)**, **Bengali (`bn-IN`)**, **Marathi (`mr-IN`)**, **Gujarati (`gu-IN`)**, **Punjabi (`pa-IN`)**, and **Odia (`od-IN`)**.
4. **Scan Rate Card / Price List** — snap a photo of a handwritten or printed price list; Sarvam Vision + Sarvam 105B turn it into usable store prices persisted locally.
5. **Real-World Kirana Counter Polish** — Dynamic **UPI QR code**, **1-click WhatsApp receipt**, clean **Print Bill** receipt (`@media print`), and daily **Today's Bills | Total Sales** tracker.

---

## 5 Sarvam AI Products Used

All endpoints use the `api-subscription-key` header and follow verified documentation from [docs.sarvam.ai](https://docs.sarvam.ai):

| # | Product | Model | Verified Endpoint | Role in VoiceBill |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Saaras** (STT) | `saaras:v4` | `POST https://api.sarvam.ai/speech-to-text` | Auto-detects spoken language (`language_code: "unknown"`) in `codemix` mode across 25-second chunks for unlimited recording length. |
| **2** | **Sarvam 105B** (LLM) | `sarvam-105b-conversations` | `POST https://api.sarvam.ai/v2/chat/completions` | Batches long transcripts into compact JSON extraction, handles quantity-less Telugu/Hindi/English lists, preserves unlisted items (`price_missing: true`), and structures scanned price-list text (with `sarvam-105b` `reasoning_effort: "low"` fallback on empty batches). |
| **3** | **Bulbul** (TTS) | `bulbul:v3` | `POST https://api.sarvam.ai/text-to-speech` | Speaks the final bill total in **all 10 Indian languages + English** (speaker: `shubh`, including `od-IN` for Odia). |
| **4** | **Mayura** (Translate) | `mayura:v1` | `POST https://api.sarvam.ai/translate` | Translates receipt item names into the customer's chosen Indian language via **Translate Receipt** (`POST /api/translate-bill`). |
| **5** | **Document AI / Sarvam Vision** | `sarvam-vision` | `POST /doc-ai/v1/job/parse` → `GET /status` → `GET /results` | Extracts text/tables from uploaded photos or PDFs of handwritten/printed rate cards (`POST /api/scan-catalog`) to populate custom store prices. |

> **Deterministic math guarantee:** The backend verifies matched catalog prices (custom scanned items override defaults), recomputes `line_total = qty × unit_price` and `grand_total`, and builds spoken totals from verified math so audio always matches the receipt.

---

## Project Structure

```text
Voicebill/
├── .gitignore                        # Ignores .env, node_modules, and dist
├── README.md
├── server/                           # Node.js + Express backend (ESM)
│   ├── .env.example                  # SARVAM_API_KEY & optional model overrides
│   ├── catalog.json                  # 28 starter kirana items with ₹ prices & TE/HI/EN aliases
│   ├── src/
│   │   ├── index.js                  # /api/health, /api/catalog, /api/transcribe, /api/bill-from-transcript, /api/voice-bill, /api/tts, /api/translate-bill, /api/scan-catalog
│   │   ├── sarvam.js                 # Verified client for all 5 Sarvam AI products
│   │   └── billUtils.js              # 11-lang speech templates, batching, catalog merge & validators
│   └── tests/
│       ├── api.test.js               # Mocked API contract tests for all endpoints
│       └── billUtils.test.js         # Unit tests (32-item & 14-item Telugu lists, 11 languages, mergeCatalogs)
└── client/                           # React + Vite + Tailwind CSS + Motion frontend
    └── src/
        ├── App.jsx                   # Single-screen receipt, chunk queue, sales counter & modals
        ├── components/
        │   ├── Header.jsx            # VoiceBill wordmark + 11-language dropdown + Light/Dark toggle
        │   ├── MicButton.jsx         # Unlimited tap/hold MediaRecorder (25s background rotation)
        │   ├── kokonut/StatusIsland.jsx # Dynamic Island status & expandable live transcript pill
        │   ├── ReceiptTable.jsx      # Translate Receipt toggle + editable qty/₹ rate rows
        │   ├── CatalogDrawer.jsx     # Searchable price list + Scan Price List (Photo) flow
        │   └── UpiQrModal.jsx        # Live UPI payment QR modal (editable saved UPI ID)
        └── utils/format.js           # 11 language options, INR formatting, UPI/WhatsApp/localStorage helpers
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js 20+**
- A **Sarvam AI API key** from [dashboard.sarvam.ai](https://dashboard.sarvam.ai)

### 1. Backend (`/server`)
```bash
cd server
cp .env.example .env    # PowerShell: Copy-Item .env.example .env
# Add your real SARVAM_API_KEY to server/.env
npm install
npm run dev             # http://localhost:5000
```

### 2. Frontend (`/client`)
```bash
cd client
npm install
npm run dev             # http://localhost:5173 (proxies /api to localhost:5000)
```

### 3. Tests & Production Build
```bash
cd server && npm test
cd ../client && npm run build
```

---

## Deployment

- **Frontend (Vercel):** Root directory `client`, Framework `vite`, Build Command `npm run build`, Output Directory `dist`, Env var `VITE_API_URL=<your-render-url>`.
- **Backend (Render):** Root directory `server`, Start Command `npm start` (`node src/index.js`), Env vars `SARVAM_API_KEY`, `FRONTEND_URL=<your-vercel-url>`.

---

## Security Notes

- `SARVAM_API_KEY` stays strictly on the backend (`/server/.env` / Render env vars) and is never sent to the browser.
- `.gitignore` excludes `.env`, `.env.*`, `node_modules/`, and `dist/`.
