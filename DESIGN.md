---
name: VoiceBill
description: Warm kirana counter ledger system for voice-first Indian retail billing.
colors:
  paper: "#f7f4ee"
  sheet: "#fdfbf7"
  well: "#efe9df"
  ink: "#1f1b16"
  ink-secondary: "#5e554a"
  ink-muted: "#61584d"
  accent: "#1a5c44"
  accent-hover: "#144835"
  night: "#161513"
  night-card: "#1c1a18"
  night-well: "#262421"
  chalk: "#efe9de"
  chalk-secondary: "#b0a99e"
  chalk-muted: "#9c968b"
  accent-dark: "#4cc38a"
  positive: "#15803d"
  negative: "#c9363b"
  negative-dark: "#e87175"
  pending: "#9a5b0c"
  pending-dark: "#d89c46"
typography:
  title:
    fontFamily: "DM Sans, Noto Sans Telugu, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  body:
    fontFamily: "DM Sans, Noto Sans Telugu, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "DM Sans, Noto Sans Telugu, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: "0em"
  mono-figure:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "1.875rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0em"
    fontFeature: "'tnum' 1"
  mono-meta:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: "0em"
    fontFeature: "'tnum' 1"
rounded:
  md: "6px"
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "36px"
  card-ledger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "20px"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "36px"
---

# Design System: VoiceBill

## Overview

**Creative North Star: "The Kirana Counter Ledger"**

VoiceBill is designed like a well-kept Indian shop memo pad and stamp register rather than a generic SaaS dashboard. Every surface sits calm and neutral — warm receipt paper (`#f7f4ee`) in daytime shops and deep warm graphite (`#161513`) at night — so spoken transcripts, itemized quantities, and ₹ totals read immediately without visual clutter.

Color is withheld from decorative chrome and spent strictly on meaning: one deep forest-stamp accent (`#1a5c44`) anchors the voice record key and primary action in light mode, flipping to crisp chalk (`#efe9de`) on dark mode. Amber ink signals missing rates and pending udhaar credit; muted crimson signals active recording and destructive actions.

We deliberately reject gradients, neon glows, dot-matrix backgrounds, glass blur bars, decorative sparkle icons, uppercase wide-tracked labels, and bouncy springs.

**Key Characteristics:**
- Ruled memo-pad receipt sheet with a perforated top edge and aligned mono figures
- Tactile matte voice record key housed in a hairline outer bezel
- Warm paper light theme and warm graphite dark theme sharing identical hierarchy
- Strict 4px spacing rhythm and nested corner radii across desktop and mobile
- Accessible WCAG AA contrast (≥4.5:1) verified across every light and dark text pairing

## Colors

One warm neutral ramp paired with a single forest-stamp accent and three semantic ink roles.

### Primary
- **Forest Stamp (`#1a5c44`)**: Primary voice record key, brand glyph tile, and primary buttons in light mode (7.64:1 contrast with `#fdfbf7`).
- **Forest Stamp Deep (`#144835`)**: Hover state for primary buttons in light mode.
- **Leaf Signal (`#4cc38a`)**: Quiet selection, focus outline, and positive highlight in dark mode.

### Neutral
- **Receipt Paper (`#f7f4ee`)**: Light page background and sticky top bar.
- **Memo Sheet (`#fdfbf7`)**: Primary card, receipt sheet, modal, and header control surface.
- **Ledger Well (`#efe9df`)**: Recessed tab tracks, status strips, and hover wash.
- **Carbon Ink (`#1f1b16`)**: Primary text in light mode.
- **Warm Slate (`#5e554a`)**: Secondary text in light mode.
- **Muted Umber (`#61584d`)**: Captions, icons, and meta text in light mode (5.78:1 on `#efe9df`).
- **Graphite Night (`#161513`)**: Dark page background and recessed inputs.
- **Graphite Card (`#1c1a18`)**: Dark card, receipt, and drawer surface.
- **Graphite Well (`#262421`)**: Dark tab tracks, hover wash, and status strip.
- **Chalk (`#efe9de`)**: Primary text and high-contrast primary action fill in dark mode.
- **Chalk Secondary (`#b0a99e`)**: Secondary text in dark mode.
- **Chalk Muted (`#9c968b`)**: Muted labels and icons in dark mode (5.27:1 on `#262421`).

### Semantic
- **Stamp Green (`#15803d`)**: Confirmed discounts and ready indicator dot in light mode (4.85:1 on `#fdfbf7`).
- **Ledger Red (`#c9363b` light / `#e87175` dark)**: Active recording key, errors, and delete actions.
- **Udhaar Amber (`#9a5b0c` light / `#d89c46` dark)**: Missing item rates and unpaid credit bills.

**The Single-Ink Rule.** Inactive chrome, icons, and borders never carry accent or semantic saturation; color appears only when a control is primary, active, missing a rate, pending udhaar, or reporting an error.

**The Pure-White QR Rule.** Payment QR code containers always keep a pure `#ffffff` quiet zone regardless of theme so phone cameras scan reliably.

## Typography

**Body / UI Font:** `DM Sans` with `Noto Sans Telugu` and `Noto Sans Devanagari` fallbacks for natural multilingual Indic script rendering.
**Figures & Meta Font:** `IBM Plex Mono` (`tabular-nums`) for every bill number, timer, quantity, rate, line total, grand total, and item count.

### Hierarchy
- **Brand Wordmark** (`600`, `16px`, `1.25`, `0em`): Flat `VoiceBill` header title.
- **Grand Total Figure** (`500`, `30px`, `1.0`, `IBM Plex Mono`, `tabular-nums`): Single dominant numerical readout on the receipt.
- **Ledger Stat Figure** (`500`, `20px`, `1.2`, `IBM Plex Mono`, `tabular-nums`): Today's bills and today's sales summary.
- **Body / Row Item** (`500`, `14px`, `1.45`, `0em`): Item names inside the receipt sheet.
- **Control / Meta Label** (`400`–`500`, `12px`, `1.33`, `0em`): Sentence-case buttons, column labels, unit hints, and bill timestamps.

**The Sentence-Case Rule.** Avoid uppercase wide-tracked micro-labels; hierarchy comes from size, position, and text tone rather than shouting caps or heavy 700–900 weights.

## Layout

- **Desktop Counter Desk (`lg:` ≥1024px):** Two-column grid capped at `1024px` (`max-w-5xl`), `320px` sticky left rail (voice key, status strip, sample orders, today's ledger figures) plus fluid right workspace (memo-pad receipt sheet and collapsible store price list), `32px` gutter.
- **Mobile & Tablet (`<1024px`):** Single vertical reading stack with `16px`–`24px` side padding: voice key → status → sample orders → daily figures → receipt sheet → store price list.
- **Top Bar:** Sticky `56px` height (`h-14`) on page background separated by one bottom hairline.
- **Receipt Table Grid:** Fixed matching column tracks on header and rows (`minmax(0,1fr) 96px 64px 60px 28px` mobile; `104px 68px 72px 28px` desktop) so quantities, rates, and amounts align vertically.

## Elevation & Depth

Flat tonal layering with `9%` ink hairlines (`rgba(31, 27, 22, 0.09)` light; `rgba(239, 233, 222, 0.09)` dark) instead of heavy drop shadows.

### Shadow Vocabulary
- **Ledger Sheet** (`0 1px 2px rgba(31, 27, 22, 0.05), 0 8px 24px rgba(31, 27, 22, 0.05)`): Used only on the receipt sheet in light mode; removed in dark mode where tonal steps carry depth.
- **Floating Popover** (`0 8px 24px rgba(31, 27, 22, 0.10)`): Language menu, modals, and toasts in light mode.
- **Tactile Key Top Highlight** (`inset 0 1px 0 rgba(255, 255, 255, 0.14)`): Subtle bevel inside primary buttons and the matte voice key.

**The Quiet Hairline Rule.** On dark themes, depth comes strictly from `#161513` → `#1c1a18` → `#262421` surface steps and `9%` chalk hairlines; never use colored glows or outer blurs.

## Shapes

Nested radii keep inner controls optically parallel with outer containers:
- **Modals & Error Cards:** `16px` (`rounded-2xl`)
- **Cards, Receipt Sheet & Drawers:** `12px` (`rounded-xl`)
- **Buttons, Inputs, Stepper & Segmented Tracks:** `8px` (`rounded-lg`)
- **Active Segment Tabs, Small Badges & Icon Buttons:** `6px` (`rounded-md`)
- **Voice Record Key Only:** `9999px` (circular hardware-style key)

A `1px` repeating dashed perforation (`.receipt-edge`) sits along the top of the receipt sheet as the product's paper cue.

## Components

- **Header:** Flat `32px` solid mark + `VoiceBill` wordmark on the left; `History`, `Settings`, `Language` dropdown, and theme toggle (`36px` tall) on the right.
- **Voice Record Key:** `96px` matte disc inside a hairline outer bezel; solid forest stamp when idle, muted crimson when recording, recessed neutral spinner when drafting, with inline mono `MM:SS` timer while active.
- **Status Strip:** Flat recessed bar reporting `Ready · 11 languages`, live transcript (expandable via click, `Enter`, or `Space`), warnings with `Retry`, and errors with `role="alert"`.
- **Receipt Sheet:** Ruled `divide-y` ledger rows with inline qty stepper (`-` / input / `+`), `₹` rate input highlighted in udhaar amber when missing, mono line total, and remove control. Always includes `Modify by voice`, `Translate` (non-English), `Paid / Udhaar` toggle, `Replay voice total`, `Complete and new bill`, `Show QR`, `WhatsApp`, `Save PNG`, and `Print`.
- **Shareable Receipt Card:** Always rendered dark ink on `#ffffff` paper (`360px` wide) for crisp PNG sharing and printing in either theme.
- **Modals & Drawers (`ShopSettingsModal`, `UpiQrModal`, `BillHistoryDrawer`):** Dismiss on backdrop click and `Escape`, label every form control explicitly, and use `cubic-bezier(0.22, 1, 0.36, 1)` transitions (`160–240ms`).

## Do's and Don'ts

### Do:
- **Do** use `IBM Plex Mono` with `tabular-nums` for every price, quantity, timer, count, and bill number.
- **Do** keep `4.5:1` contrast minimum across all muted labels, inputs, and semantic states in both themes.
- **Do** honor `prefers-reduced-motion` via `<MotionConfig reducedMotion="user">` and CSS media rules.
- **Do** give modals, drawers, and dropdowns `Escape`-key dismissal and explicit `<label htmlFor>` / `aria-label` bindings.
- **Do** keep one consistent `lucide-react` icon stroke (`1.5`) inheriting the surrounding text color.

### Don't:
- **Don't** add gradients, colored drop shadows, `animate-ping`, shimmer text, or `Sparkles` icons.
- **Don't** use uppercase wide-tracked labels or `700–900` weights for headings.
- **Don't** use exclamation marks in UI copy or toasts.
- **Don't** style payment QR containers dark; keep pure `#ffffff` behind QR modules.
- **Don't** revert `.hairline` child rules on Tailwind `divide-y` / `divide-x` containers to default `#e5e7eb` gray.
