---
name: "Encycla MindMaze"
description: "Dark-first visual encyclopedia trivia design system pairing deep midnight surfaces, luminous periwinkle accents, and crisp editorial-modern typography."
---

## Overview

Encycla MindMaze is a nocturnal visual encyclopedia expedition where players explore mysterious imagery with a spotlight loupe, answer before the warm light fades, and uncover the story behind each subject. The interface blends *Myst*-inspired architectural stillness with an antique exploration atlas: deep midnight-blue and stone surfaces frame the artwork, while ivory typography, subtle brass hairlines, and warm amber light guide every choice.

- **Audience:** Curious explorers, solo players, and friend groups on desktop and mobile web.
- **Style:** Nocturnal exploration atlas—deep midnight blue, carved stone, warm ivory, subtle brass, and editorial typography without SaaS chrome or neon clutter.

## Colors

The palette is anchored by **Subtle Brass** (`#D4AF63` in dark mode, `#8A6823` in light mode) and **Warm Light** (`#F5B971`) over **Midnight Blue** (`#0A101D`) and **Stone** (`#141D2E` to `#26334D`) surfaces, with **Ivory** (`#F3ECE0`) typography.

- **Primary (Brass):** Guides primary expedition CTAs, active loupe reticles, and selected destinations.
- **Secondary (Warm Light / Amber):** Marks active timer filaments, streaks, and discovery highlights.
- **Tertiary (Slate Sky / Sage):** Distinguishes multiplayer paths and completed encyclopedic articles.
- **Gold & Success:** Semantic accents for XP, leaderboard ranks, and confirmed answers.

```yaml
colors:
  gold: "#D4AF63"
  success: "#4ADE80"
  warning: "#F5B971"
  light:
    primary: "#8A6823"
    on-primary: "#FFFFFF"
    primary-container: "#E8D5A7"
    on-primary-container: "#3B2A07"
    secondary: "#2B5B6C"
    on-secondary: "#FFFFFF"
    secondary-container: "#CBE6EF"
    on-secondary-container: "#0F313D"
    tertiary: "#4B6358"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#CFE2D8"
    on-tertiary-container: "#182E24"
    error: "#B42318"
    on-error: "#FFFFFF"
    error-container: "#FEE4E2"
    on-error-container: "#7A271A"
    background: "#F5F0E6"
    on-background: "#141D2E"
    surface: "#F5F0E6"
    surface-dim: "#E6DEC8"
    surface-bright: "#FAF7F0"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#EFE9DC"
    surface-container: "#E7DFCE"
    surface-container-high: "#DED4BF"
    surface-container-highest: "#D4C8AF"
    on-surface: "#141D2E"
    surface-variant: "#DDD6C7"
    on-surface-variant: "#4A5264"
    outline: "#7A7467"
    outline-variant: "#C7BFAE"
    inverse-surface: "#141D2E"
    inverse-on-surface: "#F3ECE0"
    inverse-primary: "#D4AF63"
  dark:
    primary: "#D4AF63"
    on-primary: "#0A101D"
    primary-container: "#3B2E16"
    on-primary-container: "#F3DFAC"
    secondary: "#F5B971"
    on-secondary: "#1F1406"
    secondary-container: "#3D2A14"
    on-secondary-container: "#FDE2BF"
    tertiary: "#8CB4C9"
    on-tertiary: "#0A1E29"
    tertiary-container: "#1B3544"
    on-tertiary-container: "#CBE6F5"
    error: "#F87171"
    on-error: "#2B0909"
    error-container: "#5C1414"
    on-error-container: "#FECACA"
    background: "#0A101D"
    on-background: "#F3ECE0"
    surface: "#0A101D"
    surface-dim: "#070B14"
    surface-bright: "#26334D"
    surface-container-lowest: "#070B14"
    surface-container-low: "#101829"
    surface-container: "#141D2E"
    surface-container-high: "#1D283D"
    surface-container-highest: "#26334D"
    on-surface: "#F3ECE0"
    surface-variant: "#2B374E"
    on-surface-variant: "#B8B2A6"
    outline: "#7B8599"
    outline-variant: "#33415C"
    inverse-surface: "#F3ECE0"
    inverse-on-surface: "#141D2E"
    inverse-primary: "#8A6823"
```

## Typography

**Cinzel** gives *ENCYCLA*, destination titles, and encyclopedia headings an engraved expedition-atlas voice. **Plus Jakarta Sans** handles all UI controls, answer choices, and article copy with crisp legibility. **JetBrains Mono** renders countdowns, coordinates, XP, and room codes in tabular figures.

```yaml
typography:
  display-lg:
    fontFamily: "Cinzel"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 62px
    letterSpacing: 1.5px
  display-lg-mobile:
    fontFamily: "Cinzel"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: 1px
  headline-lg:
    fontFamily: "Cinzel"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: 0.5px
  headline-lg-mobile:
    fontFamily: "Cinzel"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0.25px
  headline-md:
    fontFamily: "Cinzel"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0.25px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.5px
  mono-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0.5px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.8px
```

## Layout & Spacing

Desktop screens use a centered max-width container (`1200px`) with a 12-column responsive grid, `24px` gutters, and `32px` outer padding. Mobile screens (`390px`) collapse to a single-column stack with `16px` page margins and `12px–16px` card gaps. Every spacing token sits on a strict `4px` / `8px` grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is communicated through tonal layering (`surface` -> `surface-container-low` -> `surface-container` -> `surface-container-high`) paired with subtle `1px` ghost borders (`outline-variant` at low opacity). Heavy drop shadows and neon glow blobs are avoided so image subjects and answer states remain crisp.

## Shapes

Cards and visual frames use generous rounded corners (`16px`–`24px`) echoing the mode cards in `accueil.png`, while buttons, pills, and answer options use `12px` or `full` pill radii for tactile clarity.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are immediate and tactile. Button presses, answer selection, and card hover lifts respond within `150ms` using `transform` and `opacity` only, while modal/panel transitions decelerate over `250ms`. Timers and streak counters update without layout shift.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Language & Tone:** French throughout (`lang="fr"`). Cultured, encouraging, and direct—never pompous or generic.
- **Capitalisation:** Sentence case for rules, subtitles, and article copy; crisp short titles for mode cards and action buttons.
- **Terminology:** Use *chrono* (not *minuterie*), *vies* (3 hearts), *série* (streak), *salon privé* (private room), and *code du salon* (room code).
- **Keyboard & Numbers:** Tabular numerals (`tabular-nums`) for all timers, XP, scores, and ranks.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
