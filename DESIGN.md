# Money OS — IITD Edition · Design System

> Warm Paper Editorial (Light) + Braun Obsidian (Dark). ₹0 offline-first iPhone PWA engineered for single-thumb logging, zero visual noise, and crisp financial legibility.

## 1. Visual References & Principles
- **Editorial Calm (Cosmos + Dime):** One primary number per hero surface, generous negative space, crisp `1px` hairlines instead of heavy shadows.
- **Measured Progress (Wise):** Hairline `3px` progress tracks for weekly pace and checklists; `8px` tracks reserved for primary bucket/goal meters.
- **Scannable Ledger (Monzo):** Uppercase tracked date headers with right-aligned daily totals, monochrome `1.5px` stroke icons, muted tag pills, right-aligned tabular numerals.
- **Single-Thumb Quick-Add (Dribbble half-sheet):** Bottom sheet with preset chips right under the thumb, split-size centered rupee input, and `−50 / +50` tactile steppers.
- **Zero Slop Rules:**
  - No neon accents, purple/blue AI gradients, or rainbow icon squircles.
  - No heavy drop shadows (`box-shadow` restricted to ultra-subtle sheet/dock separation).
  - No raw emoji UI chrome — crisp monochrome inline SVG icons only (`1.5px` stroke).
  - No external CDN fonts, CSS, or scripts (100% offline-first).

## 2. Color Tokens

### Light Mode — Warm Paper (default & `data-theme="light"`)
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg` | `#FAF9F6` | App canvas |
| `--surface` | `#FFFFFF` | Primary cards, bottom sheet |
| `--surface-2` | `#F3F1EC` | Muted cards, inputs, segmented track, icon wells |
| `--border` | `#E5E3DC` | `1px` structural hairlines |
| `--border-strong` | `#D6D3CB` | Hover/active hairlines, dividers, inactive chart bars |
| `--ink` | `#141413` | Primary text, active buttons, today's bar |
| `--muted` | `#6B6A66` | Secondary labels, eyebrows, captions (≥ 5.1:1 on paper) |
| `--sage` | `#2F5D50` | On-pace, ring-fenced, surplus, positive flows |
| `--sage-soft` | `rgba(47, 93, 80, 0.11)` | Soft tint behind sage pills/checks |
| `--terracotta` | `#B5543A` | Over-pace, warnings, destructive actions, party leak accent |
| `--terracotta-soft` | `rgba(181, 84, 58, 0.11)` | Soft tint behind terracotta pills/buttons |
| `--amber` | `#A8762E` | Watch-pace bar fills & dots |
| `--amber-soft` | `rgba(168, 118, 46, 0.12)` | Soft tint behind amber pills |
| `--amber-text` | `#84591D` | Accessible dark amber text inside light pills |
| `--dock-bg` | `rgba(250, 249, 246, 0.86)` | Translucent floating tab dock (`backdrop-filter`) |

### Dark Mode — Braun Obsidian (`prefers-color-scheme: dark` & `data-theme="dark"`)
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg` | `#0B0B0C` | App canvas |
| `--surface` | `#161618` | Primary cards, bottom sheet |
| `--surface-2` | `#1E1E21` | Muted cards, inputs, segmented track, icon wells |
| `--border` | `#2A2A2E` | `1px` structural hairlines |
| `--border-strong` | `#3A3A40` | Active borders, dividers |
| `--ink` | `#F5F4F0` | Primary text, active buttons, today's bar |
| `--muted` | `#8E8D89` | Secondary labels, eyebrows (≥ 5.4:1 on surface) |
| `--sage` | `#4E9A84` | On-pace, ring-fenced, surplus |
| `--sage-soft` | `rgba(78, 154, 132, 0.16)` | Soft tint |
| `--terracotta` | `#D97757` | Over-pace, destructive, party accent |
| `--terracotta-soft` | `rgba(217, 119, 87, 0.16)` | Soft tint |
| `--amber` | `#D4A14E` | Watch-pace |
| `--amber-soft` | `rgba(212, 161, 78, 0.16)` | Soft tint |
| `--amber-text` | `#E3B465` | Accessible amber text |
| `--dock-bg` | `rgba(18, 18, 20, 0.84)` | Translucent floating tab dock |

Explicit `data-theme="light"` or `data-theme="dark"` overrides `prefers-color-scheme`. Auto mode leaves `data-theme` unset or set to `"auto"`, allowing the media query to respond live.

## 3. Typography
- **Font stack:** `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, sans-serif` (zero network requests, native iOS crispness).
- **Tabular numerals:** `font-variant-numeric: tabular-nums` enforced on `.num`, `.amount`, `.hero-number`, `.tx-amount`, `.kpi-val`, `.check-amount`, `.bucket-nums`, `.tag-bar-val`, `.preset-chip-price`, `.amount-input`.
- **Hierarchy:**
  - Hero split-size currency: `.hero-cur` (`24px`, `500`, `var(--muted)`) + `.hero-int` (`44px`, `700`, `-0.035em`, `line-height: 1`).
  - Topbar title: `20px`, `700`, `-0.025em`.
  - Card title: `15px`, `600`, `-0.015em`.
  - Eyebrow micro-label: `11px`, `600`, `letter-spacing: 0.07em`, `text-transform: uppercase`, `var(--muted)`.
  - Body text: `14px`, `line-height: 1.45`.
  - Meta / tags / captions: `11.5–12.5px`.

## 4. Spacing, Radii & Ergonomics
- **Viewport frame:** `max-width: 460px; margin: 0 auto`, horizontal padding `16px`. On desktop (`>= 500px`), centered column framed by `1px` side hairlines on `--outer-bg`.
- **Safe areas:**
  - Top: `padding-top: calc(10px + env(safe-area-inset-top))`
  - Bottom: `padding-bottom: calc(108px + env(safe-area-inset-bottom))` so bottom cards/rows clear the floating tab dock & `+` button cleanly.
- **Radii:**
  - Cards & hero: `18px` (`14–16px` internal padding)
  - Nested tiles / presets / inputs / rows: `12px`
  - Buttons: `12px` (pill variants `999px`)
  - Bottom sheet top corners: `24px`
  - Tab dock & FAB: `999px` pill
- **Grid gaps:** `12px` between cards/sections, `8–10px` between compact tiles.
- **Tap targets:** `44px+` minimum height on primary buttons, inputs, sheet controls, tab items, check rows, and ledger rows.
- **Tactile feedback:** `:active` press scales subtly to `transform: scale(0.985)` (disabled automatically under `prefers-reduced-motion: reduce`).

## 5. Bottom Dock & Thumb-Zone `+` Geometry
- `.tab-dock` sits fixed at `bottom: calc(14px + env(safe-area-inset-bottom))`, spanning from left `16px` inside the shell to `80px` from the shell's right edge.
- `.fab-add` (`56px × 58px`) sits inline on the exact same vertical baseline on the right (`right: 16px` inside the shell), leaving an `8px` breathing gap between dock and `+`.
- Neither element overlaps cards when scrolled to the bottom, and the sheet (`z-index: 60`) and toast (`z-index: 70`) layer cleanly above them.

## 6. PWA Icons (`icons/`)
Minimal Swiss-editorial icons rendered via Python PIL at 4× supersampling with LANCZOS downsampling:
- Full-bleed deep obsidian canvas (`#141413`) — no pre-rounded corners (iOS masks `apple-touch-icon` natively).
- Optically centered warm paper (`#FAF9F6`) `₹` glyph in Helvetica Neue Bold.
- Crisp thin sage (`#4E9A84`) horizontal accent bar directly underneath for subtle brand recognition.
- Assets: `icon-192.png` (192×192), `icon-512.png` (512×512), `apple-touch-icon.png` (180×180).

## 7. Extra CSS Hooks Added for `frontend`
Beyond the base contract, `styles.css` includes optional semantic helpers:
- `.month-switcher`, `.month-label`, `.allowance-badge` (compact topbar controls)
- `.quick-strip`, `.quick-chip`, `.quick-chip-name`, `.quick-chip-price` (1-tap Today strip)
- `.chart-tooltip`, `.callout` (Insights chart tap readout & savings insight block)
- `.rollover-grid`, `.rollover-item`, `.rollover-hist-row`, `.wishlist-card`, `.wishlist-actions` (Goals tab)
- `.filter-bar`, `.active-filter-chip` (Log active filter readout)
- `.sheet-header-btn`, `.bucket-chip`, `.bucket-chip.active`, `.tag-chip`, `.tag-chip.active`, `.tag-input-row` (Quick-Add half-sheet controls)
- `.toast-wrap`, `.toast.show`, `.toast-undo` (dock-aware toast with Undo action)
- `.install-step`, `.install-num` (Safari Add to Home Screen guide)

## 8. v2 Components (Quick-Log Keypad, Yulu, Parents, Subs & UPI Sync)
- **Compact Hero (`.hero-card.compact`):** Tightened padding (`12px 14px`), `34px` hero integer, and slim KPI tiles so the hero + Quick-Log Keypad sit together above the fold on `390×844`.
- **Topbar Sync Pill (`.topbar-sync-btn`):** Compact `32px` pill (`UPI`) paired with tighter `.topbar` spacing (`18px` title, `26px` month arrows, `32px` allowance badge) so `Money OS` + `< Dec 2026 >` + `UPI` + `₹20k` stay cleanly on one line at `390px`.
- **On-Screen Quick-Log Keypad:** `.keypad-card`, `.kp-tabs`/`.kp-tab` (`.active`), `.kp-grid` (`.cols-3`), chunky `54px` `.kp-btn` (`.kp-btn-label`, `.kp-btn-price`), stackable `.bracket-row` (`1.25fr 1.25fr 0.85fr` giving `+₹50` and `+₹20` extra thumb width) with `56px` `.bracket-btn` (`.primary`), and sage-tinted `.kp-tray` (`.kp-tray-amount`, `.kp-tray-meta`, `.kp-tray-actions`).
- **Yulu Wallet Strip:** `.yulu-strip`, `.yulu-bal`, `.yulu-sub`, `.yulu-actions`.
- **Goals — Ask Parents & Subscriptions:** `.parent-savings-banner`, `.toggle-switch` (`.on`) + `.toggle-knob`, `.parent-row`/`.parent-info`/`.parent-title`/`.parent-meta`/`.parent-cat-pill`, clickable 3-state `.parent-status` (`.is-to-ask`, `.is-requested`, `.is-got`), `.sub-row`/`.sub-info`/`.sub-title`/`.sub-day`/`.sub-amount`/`.sub-actions`, `.inline-add-form`.
- **Sync UPI Half-Sheet:** `.upi-textarea` (monospace), `.upi-preview-list`, `.upi-item` (`.is-dup`), `.upi-item-top`, `.bank-badge` (`.is-sbi`, `.is-icici`, `.is-upi`), `.dup-badge`, `.shortcut-steps`/`.shortcut-step`/`.shortcut-code` (horizontal-scroll safe).

## 9. v3 Components (Routine Hero, Slider & Tags, Mini-Log, Triage & Cloud Sync)
- **Routine Hero:** `.hero-routines`, `.routine-grid` (`2×2`), `.routine-tile` (`.routine-name`, `.routine-rem`, `.routine-sub`), `.hero-safe-footer` (`.hero-safe-left`, `.hero-safe-num` `27px`, `.hero-safe-formula`).
- **Keypad Custom Controls:** `.kp-custom-row`, `.kp-amt-wrap`, `.kp-amt-input`, monochrome `.kp-slider` (`22px` circular `--ink` thumb), `.kp-tag-row`, `.kp-tag-input`, `.kp-unsorted-pill` (`.active` amber highlight).
- **Mini-Log & Nightly Triage:** `.mini-log-card`, `.mini-log-row`, `.unsorted-pill-cta` (amber CTA on Today), and `.triage-card` (subtle amber hairline) / `.triage-item` / `.triage-top` / `.triage-buckets` / `.triage-b-pill` (`.active`) / `.triage-actions` on Log.
- **Insights Color Legend:** `.cat-legend`, `.cat-legend-item`, `.cat-dot` (`8px` circular swatch).
- **Investing Starter Roadmap:** `.invest-roadmap`, `.invest-step` (`.is-done`).
- **Multi-Device Sync UI:** `.sync-pill`, `.sync-dot` (`.is-synced` sage, `.is-offline` amber, `.is-local` border-strong), `.sync-box`, `.pair-link-box` (`word-break: break-all` safe).

## 10. v4 Components (Setup Banner, Scannable QR Card & Shortcuts Polish)
- **Setup Banner (`.setup-banner`):** Compact sage-tinted hairline prompt on `Today` until Cloud Sync is connected.
- **Scannable QR Card (`.qr-card`, `.qr-frame`, `.qr-caption`):** `.qr-frame` forces pure `#FFFFFF !important` background + `#E5E3DC` border around a `204×204` SVG in both Light and Dark modes so iPhone Camera scans cleanly.
- **Shortcuts & Token Links:** `.shortcut-mode-row` (compact `auto=1` / `auto=0` segmented toggle), `.shortcut-test-btn`, `.token-guide-link` (pill link matching `.btn-secondary`).

## 11. v5 Components (Pending Payment Banner, Keypad Pay Row & Regulars Sheet)
- **Pending Payment Banner:** `.pending-pay-card` (sage-tinted hairline card on `Today`), `.pending-pay-top`, `.pending-pay-title`, `.pending-pay-sub`, `.pending-pay-actions`.
- **Keypad Pay Row:** `.kp-header-actions` (`Pay / Regulars` + `Full Sheet`), `.kp-pay-row` inside `.kp-tray`, `.pay-app-btn` (`36px` hairline PhonePe/GPay pills).
- **Pay & Saved IITD Regulars Sheet:** `.payee-list`, `.payee-card` (`.selected` crisp `--ink` inset ring), `.payee-info`/`.payee-name`/`.payee-meta`, `.payee-badge` (`.is-verified` sage, `.is-set` neutral, `.is-empty` amber), `.pay-cta-grid` (`48px` dual CTAs), `.scan-btn`, `.camera-preview-wrap`/`.camera-video`, `.npci-note`.

## 12. v6 Radical Minimalism ("Calm Unlock" — Cash App × Dime × Apple Wallet)
`Today` shifts from stacked bordered cards to frameless editorial breathing room + progressive disclosure drawers (v1–v5 classes preserved for `Insights`, `Goals`, `Log`, and half-sheets):
- **Frameless Topbar:** `.zen-topbar`, `.zen-month-btn` (borderless `Dec 2026 ▾`), `.zen-top-actions`, `.zen-icon-btn` (2 quiet triggers with floating `.sync-dot`).
- **Frameless Hero:** `.zen-hero`, `.zen-eyebrow`, `.zen-amount` (`.zen-cur` `26px` muted + `.zen-int` `54px` bold tight `-0.04em`), `.zen-hairline` (`2px` centered `180px` pace meter), `.zen-whisper-btn` (1-line summary unlocking `.zen-routines-drawer.open`).
- **Single-Focus Action Pad:** `.zen-pad` (`22px` radius, zero nested boxes), `.zen-cat-bar`/`.zen-cat-btn` (`.active` underline tab bar), `.zen-pad-display` (`.zen-pad-amt-row`, `.zen-pad-amt`, `.zen-pad-clear`, `.zen-pad-note`), `.zen-brackets`/`.zen-b-btn` (`+₹50` / `+₹20` / `+₹10`, `52px`), `.zen-cta-row` (`Log` solid `--ink` pill + `Pay` outlined pill), `.zen-more-toggle` unlocking `.zen-more-drawer.open` (presets, Yulu, slider, `#tag`, `Dump?`).
- **Quiet Below-the-Fold Strips:** `.zen-today-strip`/`.zen-strip-head`/`.zen-strip-row`, `.zen-pulse-card`/`.zen-pulse-head`/`.zen-pulse-body.open`, `.zen-footer-note` (ultra-quiet bottom sample-data pill).
- **Polish:** `#pay-amount-input` adds `padding-right: 4px; min-width: 1.4ch;` so rightmost digits never clip.

## 13. v7 Craft Edition (15-Ref Taste Kit Upgrades)
- **Centralized Tokens (`Ref 13 — Wise Design`):** Canonical `:root` block declares `--canvas`, `--surface`, `--surface-2`, `--border`, `--border-strong`, `--ink`, `--muted`, `--accent`, and `--num-font` (with Dark Mode overrides under both `prefers-color-scheme: dark` and `[data-theme="dark"]`). Backward-compatible aliases (`--bg: var(--canvas)`, `--sage: var(--accent)`) preserve all v1–v6 rules.
- **Right-Aligned Tabular Columns:** `.tx-amount`, `.bucket-nums`, `.check-amount`, `.tag-bar-val`, and `.sub-amount` lock `font-variant-numeric: tabular-nums; text-align: right;`.
- **Interruptible Motion Budget (`Ref 06 — Rauno Freiberg`, `<=200ms`):** `--motion-fast` (`120ms`), `--motion-base` (`160ms`), tightened `.tab-btn`/`.toast`/`viewFadeIn`/`zenReveal`, crisp `:active { transform: scale(0.96); }` on keypad keys, pills, and primary press targets, plus `@keyframes zenShake` (`.zen-shake`, `180ms`, damped `±4px`) for empty/invalid submits. Full `prefers-reduced-motion: reduce` safety retained.
- **Tabular Digit-Roll (`Ref 04 — Benji Taylor / Family`):** `.digit-roll-wrap`, `.digit-slot`, `.digit-enter` (`200ms` `translateY(40%) → 0` + fade).
- **Hero Pacing Curve (`Ref 01 — Copilot Money`):** `.zen-pace-wrap` (`max-width: 220px`), `.zen-pace-svg` (`36px` tall), `.pace-ideal` (dotted hairline), `.pace-actual` (`.is-sage` / `.is-amber` / `.is-terracotta`), `.pace-dot`.
- **Refund / Repayment Netting (`Ref 08 — Fold Money`):** `.refund-badge` (`₹500 back`), `.tx-amount-sub` (strikethrough original figure), `.refund-section`, `.refund-row`, `.refund-form`.
- **Sankey Flow & Privacy Eye (`Ref 11 — Monarch Money`):** `.sankey-card`, `.sankey-wrap`, `.sankey-svg`, `.sankey-ribbon` (`.is-dimmed` `0.18` / `.is-active` `0.96`, `160ms` opacity), `.sankey-detail`, `.privacy-toggle`, and `[data-privacy="true"] .privacy-val` (`filter: blur(6.5px); transition: filter 160ms ease-out; user-select: none;`).

## 14. v8 Components (Smart Daily Budget & In-App Campus QR Scanner)
- **Hero Daily Budget Sub-line:** `.zen-today-sub` (`12px` muted tabular sub-line beneath hero figure; `.is-over` switches to `--terracotta`).
- **In-App QR Scanner Stage:** `.qr-scanner-stage` (`#0B0B0C`, `4/3`, `max-height: 260px`, `16px` radius), `.qr-video` (`object-fit: cover`), `.qr-reticle` (4-corner white hairline bracket overlay with `.is-scanning` gentle pulse respecting `prefers-reduced-motion` and `.is-locked` sage snap), `.qr-scan-actions` (pill buttons underneath viewfinder).
- **QR Match & Batch Setup:** `.qr-match-banner` (sage-tinted recognition confirmation; `.is-new` neutral variant), `.qr-save-toggle` (compact inline checkbox row), `.qr-batch-banner` (batch-scan status strip).

## 15. v9 Components (Tap-to-Type Exact Amount & Camera-First GPay Launch)
- **Direct Tap-to-Type Amount:** `.zen-pad-amt-btn` (dashed hairline underline cue, `scale(0.96)` press), `.zen-pad-inline-wrap`, `.zen-pad-cur` (`22px` muted `₹`), and `.zen-pad-inline-input` (`34px` bold `tabular-nums`, single bottom hairline, zero layout jump on iOS Safari).
- **Scan & Pay Preferences & Chips:** `.qr-app-pref-row` (compact `GPay | PhonePe` mini switcher + `Auto-open GPay` pill) and `.qr-saved-chips` (horizontal scrollable 1-tap saved Campus QR pills, scrollbar hidden).

## 16. v10 Components (Stitch Design System & Craft Elevation)
- **Unified `44×44px` Topbar & Context FAB:** `.month-picker-btn` opens the Month Picker sheet (no accidental label jumps) and `.icon-btn-44` unifies Privacy Eye + Settings & Sync (with `.sync-dot`) across all 4 tabs. On `Today`, `#fab-add` renders `scan` and launches Camera-First Scan & Pay; on `Insights`/`Goals`/`Log`, it renders `plus` for Quick-Add.
- **Dark Mode Pace Contrast:** `--chart-guide` lifted from `#6B6A66` to `#8E8D89` (`~5.4:1` on `#0B0B0C`), and `.pace-ideal` / daily & weekly pace guides all bind to `var(--chart-guide)`.
- **Action Pad & Privacy Coverage:** Right-edge scroll fade mask on `.zen-cat-bar`, duplicate `#kp-custom-amt` removed from drawer (clean `#kp-amt-slider` with readout), disambiguated unsorted count label (`X Unsorted today · Y total`), and `.privacy-val` coverage extended across `.zen-pulse-body`, Insights callout, Goals, and Log totals.
- **Insights v10 Sankey & Pace:** Expanded `236px` Sankey (`MIN_LABEL_GAP = 34`, `11px/10px` labels, crisp orthogonal leaders), `Category Breakdown` header shows actual `₹X spent`, `.is-amber` triggers at `>= 75%`, and calm `trending` arrow replaces `sparkles`.
- **Single-Item Triage & Dedicated Sheets:** Nightly Sort Queue shows 1 item at a time (`1 of N` stepper, 7 discretionary buckets only, `40px` `.triage-b-pill`); Settings/Sync & iPhone install guide move into a dedicated topbar sheet; Ask Parents items open a safe `parent-edit` sheet (no inline trash icon next to `38px` `.parent-status`); Wishlist funds explicitly name the pool source (`Fund +₹500 (from ₹X pool)`).
- **Scan & Pay v10 Checkout Row:** `44px` scan utility buttons, `40px` saved Campus QR chips surfaced directly under the viewfinder, and `.pay-action-row` pairs one dominant `48px` `.pay-primary-cta` (`Pay ₹X via GPay`) with a compact `.switch-app-pill` (`PhonePe`).
- **Today v10.1 Exact Stitch Fidelity:** Structured `.v10-hero-card` (eyebrow + status `.v10-pace-pill`, left `48px` safe-to-spend figure, right daily budget & days-left stack, full-width `66px` Copilot pacing curve with soft area fill + halo endpoint dot + `.v10-pace-axis`, and collapsible routine whisper divider); `.v10-pad` with pill `.v10-cat-chip` strip, inset `.v10-amt-well` live numeric input + `Clear` pill, 3×`52px` `.v10-quick-key` stackable buttons, `+ More · Presets, slider, tag` drawer, single full-width `48px` `.v10-cta-log` (`Log ₹X · Category`); and `.v10-pulse-card` with amber `.v10-unsorted-link` pill and `34×34` icon-well ledger rows.
- **v10.2 Merchant-Safe UPI & Shop QR Export:** Stores untouched `rawQr` on saved payees; `buildUpiPaymentURL()` preserves signed (`sign=`) merchant QR payloads verbatim across **GPay (`tez://`)**, **PhonePe (`phonepe://`)**, and **Paytm (`paytmmp://`)**; adds `.pay-fallback-row` (`Copy ID & Open <App>` + `Shop QR`), and a dark-mode-safe pure `#FFFFFF` `.shop-qr-stage` modal with PNG download for GPay's *Upload from Gallery*.

## 17. v11 Components (Zero-SMS Lock Screen & Home Screen Widget Kit)
- **Zero-SMS Default Posture:** Clean `?add=<amt>&bucket=<id>&note=<text>&tags=<csv>&auto=1&unsorted=<0|1>`, `?focus=pad&section=<id>&unsorted=<0|1>`, and `?scan=1&app=<gpay|phonepe|paytm>` deep links handle fast logging with zero Messages/SMS access, zero OTP exposure, and zero bank balance data. Manual SMS paste / CSV import remains strictly optional inside Sync & Catch-Up.
- **Widgets Sheet (`.widget-preview-stage`):** Live interactive preview of the **iPhone Lock Screen** (`.lock-mock-card`, `.lock-widget-rect` for `accessoryRectangular`, `.lock-widget-circ` for `accessoryCircular`) and **Home Screen 4×2 Command Center** (`.home-widget-med`, `.home-widget-left`, `.home-widget-grid`, `.home-widget-tile`, `.is-accent`).
- **Dual `₹0` Widget Runtimes (`src/widget_kit.js`):**
  - **Lock Screen Tab (Apple Shortcuts, zero extra apps):** Copyable 7-bucket template URLs, 1-tap preset links (`Nescafe ₹20`, `Night Mess ₹50`, `SDA ₹70`, `Auto ₹15`), and live in-sheet Test buttons.
  - **Home Widget Tab (free `Scriptable` iOS app):** One-tap copy/download of standalone `MoneyOS_Widget.js` supporting `accessoryCircular`, `accessoryRectangular`, `small`, and `medium` in Warm Paper Light / Braun Obsidian Dark, defaulting to Zero-Token Offline Launcher Mode (`GITHUB_TOKEN = ""`).
  - **Privacy Tab:** Editorial Zero-SMS Privacy Pledge (`.widget-privacy-list`).
