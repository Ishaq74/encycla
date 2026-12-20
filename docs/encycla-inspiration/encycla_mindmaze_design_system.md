---
name: "Encycla MindMaze"
description: "Dark-first visual encyclopedia trivia design system pairing deep midnight surfaces, luminous periwinkle accents, and crisp editorial-modern typography."
---

## Overview

Encycla MindMaze is a fast-paced visual encyclopedia game where players identify subjects against the clock, build answer streaks, and unlock the story behind each image. The interface balances arcade immediacy with editorial curiosity: deep midnight-navy surfaces eliminate glare and let photography and illustrations command attention, while luminous periwinkle, teal, and rose accents distinguish game modes and live feedback.

- **Audience:** Curious trivia players, friend groups in private rooms, and competitive online challengers across desktop and mobile web.
- **Style:** Dark-first modern arcade-editorial—structured tonal layers, subtle ghost borders, crisp pill badges, and high-contrast interactive cards.

## Colors

The palette is anchored by a luminous **Periwinkle Indigo** primary (`#C8BFFF` in dark mode, `#5D4DBC` in light mode) over deep **Midnight Navy** surfaces (`#0F1321` to `#303444`), preserving the atmospheric depth of the reference home screen while ensuring WCAG AA legibility.

- **Primary:** Guides primary actions, active mode highlights, and player progression.
- **Secondary:** Marks Solo Sujet, category exploration, and positive discovery moments.
- **Tertiary:** Highlights competitive duels, private room challenges, and streak bonuses.
- **Gold & Success:** Top-level semantic accents for XP counters, leaderboard ranks, and confirmed answers.

```yaml
colors:
  gold: "#FBBF24"
  success: "#34D399"
  warning: "#F59E0B"
  light:
    primary: "#5D4DBC"
    on-primary: "#FFFFFF"
    primary-container: "#9B8CFF"
    on-primary-container: "#31198F"
    secondary: "#006B5F"
    on-secondary: "#FFFFFF"
    secondary-container: "#62FAE3"
    on-secondary-container: "#007165"
    tertiary: "#A43073"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#F06EB2"
    on-tertiary-container: "#670043"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF8FF"
    on-background: "#171B29"
    surface: "#FAF8FF"
    surface-dim: "#D6D9ED"
    surface-bright: "#FAF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F2FF"
    surface-container: "#EBEDFF"
    surface-container-high: "#E4E7FC"
    surface-container-highest: "#DFE1F6"
    on-surface: "#171B29"
    surface-variant: "#E5E0F1"
    on-surface-variant: "#474553"
    outline: "#787584"
    outline-variant: "#C9C4D5"
    inverse-surface: "#2C303F"
    inverse-on-surface: "#EFF0FF"
    inverse-primary: "#C8BFFF"
  dark:
    primary: "#C8BFFF"
    on-primary: "#2E158C"
    primary-container: "#9B8CFF"
    on-primary-container: "#31198F"
    secondary: "#44E2CD"
    on-secondary: "#003731"
    secondary-container: "#03C6B2"
    on-secondary-container: "#004D44"
    tertiary: "#FFAFD3"
    on-tertiary: "#620040"
    tertiary-container: "#F06EB2"
    on-tertiary-container: "#670043"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0F1321"
    on-background: "#DFE1F6"
    surface: "#0F1321"
    surface-dim: "#0F1321"
    surface-bright: "#353948"
    surface-container-lowest: "#090E1B"
    surface-container-low: "#171B29"
    surface-container: "#1B1F2E"
    surface-container-high: "#252938"
    surface-container-highest: "#303444"
    on-surface: "#DFE1F6"
    surface-variant: "#474553"
    on-surface-variant: "#C9C4D5"
    outline: "#928F9E"
    outline-variant: "#474553"
    inverse-surface: "#DFE1F6"
    inverse-on-surface: "#2C303F"
    inverse-primary: "#5D4DBC"
```

## Typography

**Instrument Serif** gives the game title and encyclopedia article headlines an authoritative, museum-grade voice. **Instrument Sans** handles all UI controls, answer choices, and rules with high legibility across desktop and mobile. **Source Code Pro** renders countdown timers, XP, scores, and private room codes in tabular figures.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Serif"
    fontSize: 56px
    fontWeight: 400
    lineHeight: 64px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Instrument Serif"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 44px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-lg:
    fontFamily: "Source Code Pro"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0.5px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.4px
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
