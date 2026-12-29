# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Local Indian kirana and neighborhood retail shopkeepers working on smartphones, tablets, or counter laptops during busy peak hours. Many handle rapid spoken orders mixed across Telugu, Hindi, English, and other Indian languages alongside regular customers buying on monthly credit (udhaar).

## Product Purpose

VoiceBill turns a shopkeeper's voice into an instant, itemized ₹ receipt without typing or onboarding. A successful bill is dictated naturally in any length, priced automatically from the store catalog (or flagged cleanly when a rate is missing), edited by tap or voice, spoken back aloud, paid via QR or logged as udhaar, and shared as a receipt image or printed.

## Positioning

Combines all five Sarvam AI capabilities — unlimited chunked `saaras:v4` transcription, `sarvam-105b-conversations` extraction and voice bill editing, `bulbul:v3` speech across 11 languages (including `od-IN` for Odia), `mayura:v1` receipt translation, and `sarvam-vision` rate-card scanning — with deterministic server-side currency math and a zero-database browser ledger (IndexedDB + `localStorage`).

## Operating Context

Bright daytime counters and dim evening shops; one-handed mobile use and desktop counter setups. Shopkeepers switch between printed receipts, WhatsApp image sharing, PhonePe/GPay/Paytm merchant QR codes, handwritten wholesale rate cards, and monthly udhaar follow-ups.

## Capabilities and Constraints

- Unlimited recording length via 25-second background `MediaRecorder` chunking respecting Saaras REST's 30-second cap.
- 11 supported languages: English, Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, and Odia (`od-IN`).
- Unlisted items and quantity-less items are always retained (`qty: 1`, `price_missing: true`) and never dropped; manually entered prices auto-save to the local custom catalog.
- Voice-based bill editing (`POST /api/modify-bill`) supports adding/removing items, updating quantities, and flat ₹ discounts.
- Zero external database: shop name, uploaded merchant QR photo (resized to max 400×400), UPI ID, custom catalog, daily sales, and monthly bill/udhaar history persist locally in the browser.
- Sarvam API key stays strictly on the backend (`/server/.env` / Render env vars).
- Browser compatibility guards, `ErrorBoundary`, and backwards-compatible IndexedDB normalization protect older saved records.

## Brand Commitments

- Brand name is strictly **VoiceBill** everywhere.
- Live deployment targets: Vercel frontend (`https://voicebill-blond.vercel.app`) and Render backend (`https://voicebill-63w1.onrender.com`).

## Evidence on Hand

- `server/catalog.json` — 28 starter Indian kirana items with ₹ prices and Telugu/Hindi/English aliases.
- 3 built-in live demo orders (`Telugu grocery order`, `Hindi pantry order`, `Mixed vegetable list`) invoking the real backend pipeline.
- Automated test suite: 24/24 backend tests passing in `server/tests/`.
- No invented customer testimonials, user counts, or benchmark claims.

## Product Principles

1. Never drop a spoken item — keep missing prices visible and editable in place.
2. Deterministic math over LLM arithmetic — recompute every line total, discount, and grand total on the server and client.
3. Zero onboarding, zero account required — open the page and dictate immediately.
4. Keep every shop record local and exportable (PNG receipt, print, CSV).
5. Preserve calm, legible counter ergonomics in both bright light and evening dark rooms.

## Accessibility & Inclusion

- WCAG AA contrast (≥4.5:1) across all text tokens in both light and dark themes.
- Full keyboard support (`Escape` closes modals/drawers, `Space`/`Enter` operates the voice key and expandable transcript, visible `:focus-visible` outlines).
- `prefers-reduced-motion: reduce` honored via `<MotionConfig reducedMotion="user">` and CSS media rules.
- `aria-live="polite"` on live transcript status and grand total readouts, `role="alert"` on errors, and dynamic `<html lang>` switching across supported languages.
