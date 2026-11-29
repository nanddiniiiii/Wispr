# Design Language: Swarm Caller

> Extracted from `http://localhost:5173/` on November 29, 2026
> 283 elements analyzed

This document describes the complete design language of the website. It is structured for AI/LLM consumption — use it to faithfully recreate the visual design in any framework.

## Color Palette

### Primary Colors

| Role | Hex | RGB | HSL | Usage Count |
|------|-----|-----|-----|-------------|
| Primary | `#f7941d` | rgb(247, 148, 29) | hsl(33, 93%, 54%) | 5 |
| Secondary | `#1f2b4d` | rgb(31, 43, 77) | hsl(224, 43%, 21%) | 312 |
| Accent | `#0078a8` | rgb(0, 120, 168) | hsl(197, 100%, 33%) | 12 |

### Tonal Ramps

Generated in OKLCH from each role colour, so the steps are perceptually even. The site's own colour keeps its position in the ladder.

| Role | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|------|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|
| primary | `#ffe7b0` | `#ffda9d` | `#ffc781` | `#ffab57` | **`#f7941d`** | `#c46600` | `#a95000` | `#8c3d00` | `#752f00` | `#612400` | `#3a1000` |
| secondary | `#eaf5ff` | `#ddeaff` | `#cbd9fa` | `#b1c0e5` | `#8f9fc7` | `#7181a9` | `#5d6b90` | `#495677` | `#3a4663` | **`#1f2b4d`** | `#181e2f` |
| accent | `#c9feff` | `#b9f3ff` | `#a1e3ff` | `#7fcbf7` | `#52aadb` | `#288cbd` | **`#0078a8`** | `#005e87` | `#004d71` | `#003e5d` | `#002238` |
| neutral | `#edf5ff` | `#e1e9ff` | `#cfd8f4` | `#b5bfde` | `#949fc0` | `#7681a2` | **`#5a6484`** | `#4d5671` | `#3e465e` | `#31384d` | `#1a1e2c` |

### Semantic Pairs

| Role | Background | Foreground | Contrast | Level |
|------|------------|------------|----------|-------|
| `surface.page` | `#ffffff` | `#1f2b4d` | 13.9:1 | AAA |
| `surface.raised` | `#f4f4f2` | `#1f2b4d` | 12.62:1 | AAA |
| `action.primary` | `#f7941d` | `#1f2b4d` | 6.09:1 | AA |
| `action.secondary` | `#1f2b4d` | `#ffffff` | 13.9:1 | AAA |
| `action.accent` | `#0078a8` | `#ffffff` | 4.94:1 | AA |

### Dominance

Share of painted background area — what the page looks like, as opposed to what it declares most often.

- `#ffffff` — 88%
- `#f4f4f2` — 11%
- `#1f2b4d` — 1%
- `#f7941d` — 0%
- `#5a6484` — 0%
- `#b9bfcf` — 0%

### Neutral Colors

| Hex | HSL | Usage Count |
|-----|-----|-------------|
| `#5a6484` | hsl(226, 19%, 44%) | 81 |
| `#000000` | hsl(0, 0%, 0%) | 53 |
| `#ffffff` | hsl(0, 0%, 100%) | 36 |
| `#d9dce5` | hsl(225, 19%, 87%) | 21 |
| `#b9bfcf` | hsl(224, 19%, 77%) | 13 |
| `#333333` | hsl(0, 0%, 20%) | 4 |
| `#f4f4f2` | hsl(60, 8%, 95%) | 3 |

### Background Colors

Used on large-area elements: `#ffffff`, `#f4f4f2`

### Text Colors

Text color palette: `#1f2b4d`, `#5a6484`, `#3f4a6b`, `#ffffff`, `#333333`, `#0078a8`, `#000000`

### Full Color Inventory

| Hex | Contexts | Count |
|-----|----------|-------|
| `#1f2b4d` | text, border, background | 312 |
| `#5a6484` | text, border, background | 81 |
| `#3f4a6b` | text, border | 58 |
| `#000000` | text, border | 53 |
| `#ffffff` | background, text, border | 36 |
| `#d9dce5` | border | 21 |
| `#b9bfcf` | border, background | 13 |
| `#0078a8` | text, border | 12 |
| `#f7941d` | background | 5 |
| `#333333` | text, border | 4 |
| `#f4f4f2` | background | 3 |
| `#15803d` | background | 1 |

## Typography

### Font Families

- **Host Grotesk** — used for all (60 elements)
- **JetBrains Mono** — used for mono (41 elements)
- **Lucida Console** — used for mono (2 elements)

### Type System

- **Scale ratio** — 1.067 (minor second), anchored at 11px · 100% of sizes sit on the ladder
- **Measure** — ~42 characters per line (narrow)
- **Fluid type** — none; sizes are fixed per breakpoint

### Named Scale

| Role | Size | Weight | Line Height | Tracking |
|------|------|--------|-------------|----------|
| `display` | 24px / 1.5rem | 600 | 31.2px | -0.24px |
| `title-1` | 22px / 1.375rem | 700 | 30px | normal |
| `h2` | 18px / 1.125rem | 600 | 28px | -0.18px |
| `title-2` | 17px / 1.0625rem | 700 | 21.25px | -0.17px |
| `title-3` | 16px / 1rem | 400 | 24px | normal |
| `body` | 15px / 0.9375rem | 600 | 16.5px | normal |
| `body-sm` | 14px / 0.875rem | 600 | 21px | normal |
| `micro` | 12px / 0.75rem | 400 | 16px | normal |
| `sm-3` | 11px / 0.6875rem | 400 | 15.4px | normal |

### Type Scale

| Size (px) | Size (rem) | Weight | Line Height | Letter Spacing | Used On |
|-----------|------------|--------|-------------|----------------|---------|
| 24px | 1.5rem | 600 | 31.2px | -0.24px | p, span |
| 22px | 1.375rem | 700 | 30px | normal | a, span |
| 18px | 1.125rem | 600 | 28px | -0.18px | h2 |
| 17px | 1.0625rem | 700 | 21.25px | -0.17px | span |
| 16px | 1rem | 400 | 24px | normal | html, head, script, meta |
| 15px | 0.9375rem | 600 | 16.5px | normal | button, svg, path, span |
| 14px | 0.875rem | 600 | 21px | normal | button, span, a, p |
| 12px | 0.75rem | 400 | 16px | normal | span, dl, div, dt |
| 11px | 0.6875rem | 400 | 15.4px | normal | div, a, svg, path |

### Heading Scale

```css
h2 { font-size: 18px; font-weight: 600; line-height: 28px; }
```

### Body Text

```css
body { font-size: 15px; font-weight: 600; line-height: 16.5px; }
```

### Font Weights in Use

`400` (196x), `600` (64x), `700` (21x), `500` (2x)

## Spacing

**Base unit:** 4px

| Token | Value | Rem |
|-------|-------|-----|
| spacing-4 | 4px | 0.25rem |
| spacing-8 | 8px | 0.5rem |
| spacing-12 | 12px | 0.75rem |
| spacing-16 | 16px | 1rem |
| spacing-20 | 20px | 1.25rem |
| spacing-24 | 24px | 1.5rem |

## Border Radii

| Label | Value | Count |
|-------|-------|-------|
| xs | 2px | 2 |
| md | 6px | 8 |
| md | 10px | 4 |
| lg | 16px | 3 |
| full | 48px | 5 |
| full | 999px | 8 |

## Elevation

3 levels from 3 raw shadows · colored tint

**xs** — blur 6px, y 2px, used 8× · tinted (hue 222°)
```css
box-shadow: rgba(15, 23, 42, 0.35) 0px 2px 6px 0px;
```

**sm** — blur 24px, y 10px, used 1× · 5 layers · tinted (hue 33°)
```css
box-shadow: rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(224, 124, 5, 0.8) 0px 10px 24px -10px;
```

**md** — blur 40px, y 18px, used 1× · 5 layers · tinted (hue 224°)
```css
box-shadow: rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(31, 43, 77, 0.45) 0px 18px 40px -18px;
```

## CSS Custom Properties

### Colors

```css
--tabs-text-muted: var(--color-ink-3);
--tabs-bar-bg: var(--color-sheet);
--tabs-pill-bg: var(--color-orange);
--tw-ring-offset-shadow: 0 0 #0000;
--color-maybe-solid: #c98a00;
--tw-ring-shadow: 0 0 #0000;
--color-maybe-cell: #fbedc4;
--color-rule: #d9dce5;
--color-ink: #1f2b4d;
--color-bad-solid: #c81e26;
--color-ok-solid: #15803d;
--color-rule-2: #b9bfcf;
--color-orange-ink: #a65200;
--tw-inset-ring-shadow: 0 0 #0000;
--color-orange-deep: #e07c05;
--color-bad-cell: #fde3e3;
--color-ok-cell: #dcf2e4;
--color-orange: #f7941d;
--tw-ring-offset-color: #fff;
--color-white: #fff;
--color-full-cell: #e9ebef;
--color-full: #4a5160;
--color-ok: #0f6b3a;
--tw-border-style: solid;
--color-bad: #a3141b;
--tw-ring-offset-width: 0px;
--color-ink-3: #5a6484;
--color-ink-2: #3f4a6b;
--color-paper: #ffffff;
--color-maybe: #7c4a00;
--color-live: #e8ebf3;
--color-sheet: #f4f4f2;
```

### Spacing

```css
--spacing: 0.25rem;
--tw-space-y-reverse: 0;
```

### Typography

```css
--text-swap-dur: 150ms;
--text-swap-translate-y: 4px;
--text-swap-blur: 2px;
--text-swap-ease: ease-in-out;
--tabs-text-active: #1f2b4d;
--leading-snug: 1.375;
--text-lg: 1.125rem;
--text-base--line-height: calc(1.5 / 1);
--font-mono: "JetBrains Mono", ui-monospace, "SFMono-Regular", monospace;
--text-xl--line-height: calc(1.75 / 1.25);
--font-weight-semibold: 600;
--text-sm: 0.875rem;
--text-lg--line-height: calc(1.75 / 1.125);
--leading-tight: 1.25;
--font-sans: "Host Grotesk", "Noto Sans Devanagari", "Noto Sans Kannada", ui-sans-serif, system-ui, sans-serif;
--font-weight-bold: 700;
--text-sm--line-height: calc(1.25 / 0.875);
--text-xs: 0.75rem;
--default-font-family: "Host Grotesk", "Noto Sans Devanagari", "Noto Sans Kannada", ui-sans-serif, system-ui, sans-serif;
--text-xs--line-height: calc(1 / 0.75);
--font-weight-medium: 500;
--font-weight-normal: 400;
--text-xl: 1.25rem;
--text-base: 1rem;
--default-mono-font-family: "JetBrains Mono", ui-monospace, "SFMono-Regular", monospace;
```

### Shadows

```css
--tw-inset-shadow-alpha: 100%;
--tw-inset-shadow: 0 0 #0000;
--tw-shadow-alpha: 100%;
--tw-shadow: 0 0 #0000;
```

### Radii

```css
--radius-xl: 0.75rem;
--radius-2xl: 1rem;
--radius-md: 0.375rem;
--radius-lg: 0.5rem;
```

### Other

```css
--duration-quick: 150ms;
--duration-fast: 250ms;
--duration-medium: 350ms;
--duration-slow: 400ms;
--duration-very-slow: 500ms;
--ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1);
--acc-expand: 250ms;
--acc-collapse: 250ms;
--acc-chevron: 250ms;
--acc-ease: cubic-bezier(0.22, 1, 0.36, 1);
--panel-open-dur: 400ms;
--panel-close-dur: 350ms;
--panel-translate-y: 100px;
--panel-blur: 2px;
--panel-ease: cubic-bezier(0.22, 1, 0.36, 1);
--dropdown-open-dur: 250ms;
--dropdown-close-dur: 150ms;
--dropdown-pre-scale: 0.97;
--dropdown-closing-scale: 0.99;
--dropdown-ease: cubic-bezier(0.22, 1, 0.36, 1);
--tabs-dur: 250ms;
--tabs-ease: cubic-bezier(0.22, 1, 0.36, 1);
--toggle-dur: 350ms;
--toggle-travel: 18px;
--toggle-ov1: 1px;
--toggle-ov2: 0px;
--toggle-track: 0ms;
--toggle-ease: cubic-bezier(0.34, 1.35, 0.64, 1);
--subtle-dur: 455ms;
--subtle-distance: 0.14em;
--subtle-blur: 0.042em;
--subtle-ease: cubic-bezier(0.22, 1, 0.36, 1);
--container-md: 28rem;
--default-transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
--tw-translate-z: 0;
--tw-translate-y: 0;
--tw-translate-x: 0;
--default-transition-duration: 150ms;
--container-xl: 36rem;
--container-xs: 20rem;
```

### Dependencies

```css
0: --color-ink-3;
0: --color-sheet;
0: --color-orange;
```

## Transitions & Animations

**Easing functions:** `cubic-bezier(0.22, 1, 0.36, 1)`, `cubic-bezier(0.34, 1.35, 0.64, 1)`, `ease`, `cubic-bezier(0.4, 0, 0.2, 1)`

**Durations:** `0.25s`, `0.15s`

### Common Transitions

```css
transition: all;
transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), width 0.25s cubic-bezier(0.22, 1, 0.36, 1);
transition: color 0.25s cubic-bezier(0.22, 1, 0.36, 1);
transition: transform 0.15s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.15s cubic-bezier(0.22, 1, 0.36, 1);
transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s cubic-bezier(0.22, 1, 0.36, 1);
transition: background cubic-bezier(0.34, 1.35, 0.64, 1);
transition: transform 0.15s ease-in-out, filter 0.15s ease-in-out, opacity 0.15s ease-in-out;
transition: color 0.15s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.15s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.15s cubic-bezier(0.4, 0, 0.2, 1), outline-color 0.15s cubic-bezier(0.4, 0, 0.2, 1), text-decoration-color 0.15s cubic-bezier(0.4, 0, 0.2, 1), fill 0.15s cubic-bezier(0.4, 0, 0.2, 1), stroke 0.15s cubic-bezier(0.4, 0, 0.2, 1), --tw-gradient-from 0.15s cubic-bezier(0.4, 0, 0.2, 1), --tw-gradient-via 0.15s cubic-bezier(0.4, 0, 0.2, 1), --tw-gradient-to 0.15s cubic-bezier(0.4, 0, 0.2, 1);
```

### Keyframe Animations

**print-head**
```css
@keyframes print-head {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.7); }
}
```

**ring**
```css
@keyframes ring {
  0% { transform: scale(1); opacity: 0.5; }
  100% { transform: scale(1.75); opacity: 0; }
}
```

**bar**
```css
@keyframes bar {
  0%, 100% { transform: scaleY(0.35); }
  50% { transform: scaleY(1); }
}
```

**pulse-dot**
```css
@keyframes pulse-dot {
  0% { transform: scale(0.6); opacity: 0.8; }
  100% { transform: scale(2.6); opacity: 0; }
}
```

**dash**
```css
@keyframes dash {
  100% { stroke-dashoffset: -24; }
}
```

**ringing**
```css
@keyframes ringing {
  0%, 100% { transform: rotate(0deg); }
  10%, 30%, 50% { transform: rotate(-12deg); }
  20%, 40% { transform: rotate(12deg); }
  60% { transform: rotate(0deg); }
}
```

**t-toggle-on**
```css
@keyframes t-toggle-on {
  0% { translate: 0px; }
  55% { translate: calc(var(--toggle-travel) + var(--toggle-ov1)) 0; }
  80% { translate: calc(var(--toggle-travel) - var(--toggle-ov2)) 0; }
  100% { translate: var(--toggle-travel) 0; }
}
```

**t-toggle-off**
```css
@keyframes t-toggle-off {
  0% { translate: var(--toggle-travel) 0; }
  55% { translate: calc(0px - var(--toggle-ov1)) 0; }
  80% { translate: var(--toggle-ov2) 0; }
  100% { translate: 0px; }
}
```

**t-subtle-in**
```css
@keyframes t-subtle-in {
  0% { transform: translateY(calc(var(--subtle-distance) * var(--subtle-dir, 1))); opacity: 0; filter: blur(var(--subtle-blur)); }
}
```

**t-subtle-out**
```css
@keyframes t-subtle-out {
  100% { transform: translateY(calc(var(--subtle-distance) * var(--subtle-dir, 1) * -1)); opacity: 0; filter: blur(var(--subtle-blur)); }
}
```

## Component Patterns

Detected UI component patterns and their most common styles:

### Buttons (18 instances)

```css
.buttons {
  background-color: rgb(255, 255, 255);
  color: rgb(31, 43, 77);
  font-size: 14px;
  font-weight: 600;
  padding-top: 0px;
  padding-right: 12px;
  border-radius: 8px;
}
```

### Cards (9 instances)

```css
.cards {
  background-color: rgb(90, 100, 132);
  border-radius: 7px;
  box-shadow: rgba(15, 23, 42, 0.35) 0px 2px 6px 0px;
  padding-top: 0px;
  padding-right: 0px;
}
```

### Links (6 instances)

```css
.links {
  color: rgb(31, 43, 77);
  font-size: 22px;
  font-weight: 400;
}
```

### Footer (1 instances)

```css
.footer {
  color: rgb(90, 100, 132);
  padding-top: 0px;
  padding-bottom: 24px;
  font-size: 14px;
}
```

### Modals (2 instances)

```css
.modals {
  border-radius: 0px;
  padding-top: 0px;
  padding-right: 0px;
}
```

### Dropdowns (1 instances)

```css
.dropdowns {
  background-color: rgb(255, 255, 255);
  border-radius: 12px;
  box-shadow: rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(31, 43, 77, 0.45) 0px 18px 40px -18px;
  border-color: rgb(217, 220, 229);
  padding-top: 8px;
}
```

### Tables (1 instances)

```css
.tables {
  border-color: rgb(31, 43, 77);
  cell-style: [object Object];
}
```

### Badges (1 instances)

```css
.badges {
  background-color: rgb(247, 148, 29);
  color: rgb(31, 43, 77);
  font-size: 16px;
  font-weight: 400;
  padding-top: 0px;
  padding-right: 0px;
  border-radius: 48px;
}
```

### Tabs (3 instances)

```css
.tabs {
  color: rgb(90, 100, 132);
  font-size: 14px;
  font-weight: 600;
  padding-top: 4px;
  padding-right: 12px;
  border-color: rgb(90, 100, 132);
  border-radius: 48px;
}
```

### Tooltips (1 instances)

```css
.tooltips {
  color: rgb(31, 43, 77);
  font-size: 12px;
  border-radius: 0px;
  padding-top: 0px;
  padding-right: 0px;
}
```

### Switches (12 instances)

```css
.switches {
  background-color: rgb(185, 191, 207);
  border-radius: 999px;
  border-color: rgb(31, 43, 77);
}
```

## Component Clusters

Reusable component instances grouped by DOM structure and style similarity:

### Button — 7 instances, 1 variant

**Variant 1** (7 instances)

```css
  background: rgba(0, 0, 0, 0);
  color: rgb(31, 43, 77);
  padding: 4px 12px 4px 12px;
  border-radius: 48px;
  border: 0px none rgb(31, 43, 77);
  font-size: 14px;
  font-weight: 600;
```

### Button — 2 instances, 1 variant

**Variant 1** (2 instances)

```css
  background: rgb(255, 255, 255);
  color: rgb(31, 43, 77);
  padding: 0px 0px 0px 0px;
  border-radius: 10px;
  border: 1px solid rgb(185, 191, 207);
  font-size: 15px;
  font-weight: 600;
```

### Button — 1 instance, 1 variant

**Variant 1** (1 instance)

```css
  background: rgb(255, 255, 255);
  color: rgb(31, 43, 77);
  padding: 0px 10px 0px 10px;
  border-radius: 10px;
  border: 1px solid rgb(185, 191, 207);
  font-size: 15px;
  font-weight: 600;
```

### Button — 5 instances, 2 variants

**Variant 1** (4 instances)

```css
  background: rgba(0, 0, 0, 0);
  color: rgb(31, 43, 77);
  padding: 8px 8px 8px 8px;
  border-radius: 8px;
  border: 0px solid rgb(31, 43, 77);
  font-size: 16px;
  font-weight: 400;
```

**Variant 2** (1 instance)

```css
  background: rgb(31, 43, 77);
  color: rgb(255, 255, 255);
  padding: 12px 16px 12px 16px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0);
  font-size: 15px;
  font-weight: 600;
```

### Button — 1 instance, 1 variant

**Variant 1** (1 instance)

```css
  background: rgb(247, 148, 29);
  color: rgb(31, 43, 77);
  padding: 0px 0px 0px 0px;
  border-radius: 3.35544e+07px;
  border: 1px solid rgba(0, 0, 0, 0);
  font-size: 15px;
  font-weight: 600;
```

### Button — 2 instances, 1 variant

**Variant 1** (2 instances)

```css
  background: rgb(255, 255, 255);
  color: rgb(0, 0, 0);
  padding: 0px 0px 0px 0px;
  border-radius: 2px;
  border: 0px 0px 1px solid rgb(0, 0, 0) rgb(0, 0, 0) rgb(204, 204, 204);
  font-size: 22px;
  font-weight: 700;
```

## Layout System

**10 grid containers** and **43 flex containers** detected.

### The System

- **Content column** — 1280px wide (full-bleed — no constrained container found), 24px gutters (2% edge density)
- **Column system** — 2 columns
- **Section rhythm** — 16px vertical padding (ladder: 16px)
- **Gap scale** — 3px · 6.4px · 8px · 10px · 12px · 16px

### Container Widths

| Max Width | Padding |
|-----------|---------|
| 1440px | 24px |

### Grid Column Patterns

| Columns | Usage Count |
|---------|-------------|
| 5-column | 9x |
| 2-column | 1x |

### Grid Templates

```css
grid-template-columns: 380px 836px;
gap: 16px;
grid-template-columns: 48px 402px 72px 80px 144px;
gap: 12px;
grid-template-columns: 48px 402px 72px 80px 144px;
gap: 12px;
grid-template-columns: 48px 402px 72px 80px 144px;
gap: 12px;
grid-template-columns: 48px 402px 72px 80px 144px;
gap: 12px;
```

### Flex Patterns

| Direction/Wrap | Count |
|----------------|-------|
| column/nowrap | 3x |
| row/nowrap | 39x |
| row/wrap | 1x |

**Gap values:** `3px`, `6.4px`, `8px`, `8px 24px`, `10px`, `12px`, `16px`

## Accessibility (WCAG 2.1)

**Overall Score: 100%** — 1 passing, 0 failing color pairs

### Passing Color Pairs

| Foreground | Background | Ratio | Level |
|------------|------------|-------|-------|
| `#1f2b4d` | `#ffffff` | 13.9:1 | AAA |

## Design System Score

**Overall: 96/100 (Grade: A)**

| Category | Score |
|----------|-------|
| Color Discipline | 100/100 |
| Typography Consistency | 80/100 |
| Spacing System | 100/100 |
| Shadow Consistency | 100/100 |
| Border Radius Consistency | 90/100 |
| Accessibility | 100/100 |
| CSS Tokenization | 100/100 |

**Strengths:** Tight, disciplined color palette, Well-defined spacing scale, Clean elevation system, Consistent border radii, Strong accessibility compliance, Good CSS variable tokenization

## Z-Index Map

**20 unique z-index values** across 4 layers.

| Layer | Range | Elements |
|-------|-------|----------|
| modal | 1000,1200 | header.s.t.i.c.k.y. .t.o.p.-.0. .z.-.[.1.0.0.0.]. .b.o.r.d.e.r.-.b. .b.o.r.d.e.r.-.r.u.l.e. .b.g.-.p.a.p.e.r./.9.5. .b.a.c.k.d.r.o.p.-.b.l.u.r, div.l.e.a.f.l.e.t.-.t.o.p. .l.e.a.f.l.e.t.-.l.e.f.t, div.l.e.a.f.l.e.t.-.t.o.p. .l.e.a.f.l.e.t.-.r.i.g.h.t |
| dropdown | 122,800 | div.l.e.a.f.l.e.t.-.m.a.r.k.e.r.-.i.c.o.n. .l.e.a.f.l.e.t.-.z.o.o.m.-.a.n.i.m.a.t.e.d. .l.e.a.f.l.e.t.-.i.n.t.e.r.a.c.t.i.v.e, div.l.e.a.f.l.e.t.-.m.a.r.k.e.r.-.i.c.o.n. .l.e.a.f.l.e.t.-.z.o.o.m.-.a.n.i.m.a.t.e.d. .l.e.a.f.l.e.t.-.i.n.t.e.r.a.c.t.i.v.e, div.l.e.a.f.l.e.t.-.m.a.r.k.e.r.-.i.c.o.n. .l.e.a.f.l.e.t.-.z.o.o.m.-.a.n.i.m.a.t.e.d. .l.e.a.f.l.e.t.-.i.n.t.e.r.a.c.t.i.v.e |
| sticky | 18,36 | div.l.e.a.f.l.e.t.-.t.i.l.e.-.c.o.n.t.a.i.n.e.r. .l.e.a.f.l.e.t.-.z.o.o.m.-.a.n.i.m.a.t.e.d, div.l.e.a.f.l.e.t.-.m.a.r.k.e.r.-.i.c.o.n. .l.e.a.f.l.e.t.-.z.o.o.m.-.a.n.i.m.a.t.e.d. .l.e.a.f.l.e.t.-.i.n.t.e.r.a.c.t.i.v.e |
| base | 0,1 | span.t.-.t.a.b.s.-.p.i.l.l, button.t.-.t.a.b, button.t.-.t.a.b |

## SVG Icons

**7 unique SVG icons** detected. Dominant style: **outlined**.

| Size Class | Count |
|------------|-------|
| xs | 1 |
| sm | 4 |
| lg | 1 |
| xl | 1 |

**Icon colors:** `#1f2b4d`, `#ffffff`, `#f7941d`, `rgb(0, 0, 0)`, `currentColor`, `#4C7BE1`, `#FFD500`, `#E0BC00`

## Font Files

| Family | Source | Weights | Styles |
|--------|--------|---------|--------|
| Noto Sans Devanagari | self-hosted | 400, 600 | normal |
| Noto Sans Kannada | self-hosted | 400, 600 | normal |
| Host Grotesk | self-hosted | 300 800 | normal |
| JetBrains Mono | self-hosted | 400 800 | normal |

## Image Style Patterns

| Pattern | Count | Key Styles |
|---------|-------|------------|
| general | 9 | objectFit: fill, borderRadius: 0px, shape: square |

**Aspect ratios:** 1:1 (8x), 21:9 (1x)

## Motion Language

**Feel:** springy · **Scroll-linked:** yes

### Duration Tokens

| name | value | ms |
|---|---|---|
| `xs` | `150ms` | 150 |
| `sm` | `250ms` | 250 |

### Easing Families

- **ease-out** (10 uses) — `cubic-bezier(0.22, 1, 0.36, 1)`
- **spring** (4 uses) — `cubic-bezier(0.34, 1.35, 0.64, 1)`
- **ease-in-out** (1 uses) — `ease`
- **custom** (3 uses) — `cubic-bezier(0.4, 0, 0.2, 1)`

### Spring / Overshoot Easings

- `cubic-bezier(0.34, 1.35, 0.64, 1)`

## Component Anatomy

### button — 18 instances

**Slots:** label
**Sizes:** sm · lg

## Brand Voice

**Tone:** friendly · **Pronoun:** you-only · **Headings:** Sentence case (balanced)

### Top CTA Verbs

- **en** (1)
- **settings** (1)
- **test** (1)
- **start** (1)
- **sounds** (1)
- **night** (1)
- **watch** (1)
- **use** (1)

### Button Copy Patterns

- "en" (1×)
- "हिं" (1×)
- "ಕ" (1×)
- "settings" (1×)
- "test mode
fixed random seed: the same search gives the same calls every time." (1×)
- "interrupt by voice
start talking while the app speaks and it stops to listen." (1×)
- "sounds
dial tones while calling, a chime when a bed is found." (1×)
- "night chart
navy chart for night corridors. remembered on this device." (1×)
- "watch the guided demo
about a minute, sound on, no mic needed" (1×)
- "use my location" (1×)

### Sample Headings

> The 8 hospitals in this demo
> The 8 hospitals in this demo
> The 8 hospitals in this demo

## Page Intent

**Type:** `landing` (confidence 0.31)
**Description:** Say one sentence. Swarm Caller phones every hospital within 10 km at once and tells you where the ICU bed is. A hackathon prototype with simulated calls.

Alternates: blog-post (0.35)

## Section Roles

Reading order (top→bottom): nav → hero → content → content → nav → content → footer

| # | Role | Heading | Confidence |
|---|------|---------|------------|
| 0 | nav | — | 0.4 |
| 1 | hero | The 8 hospitals in this demo | 0.85 |
| 2 | content | — | 0.3 |
| 3 | content | The 8 hospitals in this demo | 0.3 |
| 4 | nav | The 8 hospitals in this demo | 0.4 |
| 5 | content | — | 0.3 |
| 6 | footer | — | 0.95 |

## Material Language

**Label:** `material-you` (confidence 0.45)

| Metric | Value |
|--------|-------|
| Avg saturation | 0.351 |
| Shadow profile | soft |
| Avg shadow blur | 0px |
| Max radius | 999px |
| backdrop-filter in use | no |
| Gradients | 0 |

## Imagery Style

**Label:** `photography` (confidence 0.148)
**Counts:** total 9, svg 0, icon 0, screenshot-like 0, photo-like 0
**Dominant aspect:** square-ish
**Radius profile on images:** square

## Component Library

**Detected:** `tailwindcss` (confidence 0.601)

Evidence:
- tailwind-like class density 60%

## Quick Start

To recreate this design in a new project:

1. **Install fonts:** Add `Host Grotesk` from Google Fonts or your font provider
2. **Import CSS variables:** Copy `variables.css` into your project
3. **Tailwind users:** Use the generated `tailwind.config.js` to extend your theme
4. **Design tokens:** Import `design-tokens.json` for tooling integration
