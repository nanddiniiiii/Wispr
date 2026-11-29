---
world: railway-reservation-chart
mode: operate
seed: seed:67ce4d5b6ccb6f96
---

# Swarm Caller design system

Recorded from the built app (29 Nov 2026), not from intentions. Surface contract: `.impeccable/surfaces/src-components-caller-tsx.md`. Product facts: `PRODUCT.md`.

## The world in one line

A railway reservation chart being prepared: every hospital within 10 km is a row on one chart, and each row's status prints in as its call resolves. White chart paper, blue-black navy ink, the railway's orange for the one primary action.

## Colour (tokens in `src/index.css`, `@theme`)

| Role | Day | Night | Used for |
|---|---|---|---|
| paper | `#ffffff` | `#111a2e` | page and panels |
| sheet | `#f4f4f2` | `#18223a` | column header band, transcript well |
| ink | `#1f2b4d` | `#eef1f7` | all text, primary buttons, rank numerals |
| ink-2 / ink-3 | `#3f4a6b` / `#5a6484` | `#c9d0e0` / `#a3acc2` | secondary text; never mid-grey, always a navy tint at 4.5:1 or better |
| rule / rule-2 | `#d9dce5` / `#b9bfcf` | `#2a3552` / `#3c486a` | hairlines, button borders |
| orange | `#f7941d` | same | the mic, the live "print head" dot, the language pill, focus rings. Navy glyphs on orange (5.9:1); never white text on orange |
| Available | text `#0f6b3a` on `#dcf2e4`, solid `#15803d` | `#8ee3ae` on `#143826` | brief: green |
| Maybe | `#7c4a00` on `#fbedc4`, solid `#c98a00` | `#ffd27a` on `#3d2f0c` | brief: amber (yellower than the orange so the two never read alike) |
| Full | `#4a5160` on `#e9ebef`, solid `#8a92a3` | `#c3c9d6` on `#252f47` | brief: grey |
| No answer | `#a3141b` on `#fde3e3`, solid `#c81e26` | `#ff9b9b` on `#3e171b` | brief: red; also the 108 banner |
| Calling | ink on `#e8ebf3` + orange dot | ink on `#223055` | live calls |

designlang's extraction of the running app (`docs/design/designlang-swarm-caller.md`): 96/100, WCAG 100% (0 failing pairs).

## Type

- **Host Grotesk** (variable, self-hosted in `public/fonts`): everything read as sentences. Caption 22-24px / 1.3 semibold; chart rows 16px; secondary 14-15px. Headings sentence case, tracking -0.01em.
- **JetBrains Mono** (variable, self-hosted): data only: km, minutes, clock, counts, row numbers, status words (12px, 700, caps, +0.04em). Tabular figures everywhere.
- **Noto Sans Devanagari / Kannada** (`@fontsource`): हिं and ಕ text, same weights.
- Body never below 14px; functional text never below 11px.

## Layout

- Phone (< 1024): conversation card, chart, map, stacked; a fixed bottom bar keeps the mic and the app's current line in reach.
- Desktop (1024-1399): conversation 380px | chart; map spans under the chart.
- Wide (≥ 1400): conversation 400px | chart | map 340px.
- One radius scale: 16px cards, 10px buttons, 8px small buttons, 6px status cells. No nested cards, no side stripes, no gradients.

## Components

- **Mic**: 96px orange disc, navy mic glyph; two orange rings while listening; four navy bars while the app speaks. Label under it says the state.
- **Buttons**: `.btn-ink` (primary), `.btn-line` (secondary), `.btn-orange` (mic only), `.btn-stop` (red outline). 44px tall (36px small); step up 1px on hover, press to 0.98.
- **Chart row**: fixed columns No. | Hospital + area | km | arrive | Status; second line pairs the status with its proof (the quote that decided it) plus Call / Directions / Show the call. Ranked rows show a navy numeral tile 1-3. Available rows get a faint green tint.
- **Status cell**: mono caps on a tinted cell, exactly the brief's words; live calls show "Calling" plus the sub-state (ringing, on hold, busy, retry in 30 s).
- **Map**: muted OSM tiles; orange "you" dot with navy ring; numbered pins in their row's status colour; dashed navy call lines while live; 10 km dashed circle; road route as navy over an orange halo.
- **108 banner**: full-width red band, white "Call 108" button, the search keeps running.

## Motion

- Signature moment (GSAP, `Chart.tsx`): when the last call lands, the "Chart prepared HH:MM" stamp wipes in left to right and the rank numerals pop in order. Runs once per search; skipped under reduced motion (`gsap.matchMedia`).
- Status print (React Bits `DecryptedText`): each resolved status prints left to right, once, English only (Indic scripts render directly).
- transitions.dev snippets, pasted verbatim: number subtle change (counters), text states swap (the app's line), accordion (transcripts), panel reveal (directions), menu dropdown (settings), tabs sliding (EN / हिं / ಕ), toggle (settings switches).
- Everything respects `prefers-reduced-motion`.

## Voice and copy

Every spoken English line is the brief's wording ("Which area are you in?", "Sorry, it is noisy. Please say just the area name.", "Found one bed already, still checking others.", "No ICU beds nearby. Search a bigger area?"). Buttons name their action. The footer says once, plainly, that hospitals are fictional and calls simulated.
