# Developer guide

[Français](../fr/developpeur.md) · [Index](../README.en.md)

Local setup, architecture, scripts, tests, CI and conventions. To contribute: [CONTRIBUTING.en.md](../../CONTRIBUTING.en.md). For content: [Editorial pipeline](content.md). Long references: [PROTOCOL.md](../PROTOCOL.md), [DATA-MODEL.md](../DATA-MODEL.md), [TESTING.md](../TESTING.md), [ADR.md](../ADR.md).

## Prerequisites

- Node.js **22**, pnpm **10.28** (`corepack enable`), Git.

```bash
git clone https://github.com/polbotweb/encycla.git && cd encycla
pnpm install --frozen-lockfile
cp .env.example .env
pnpm run dev
```

The Vite client is at `http://localhost:5173` (proxy for `/api` and `/socket.io`). The server is at `http://localhost:3000`. Migrations and question sync run at startup.

## Scripts

| Script | Role |
| --- | --- |
| `pnpm dev` | Vite client + `tsx watch` server. |
| `pnpm build` | Client (Vite, precompressed assets) + server (esbuild bundle `dist/server/index.js`). |
| `pnpm start` | Production server from `dist/`. |
| `pnpm lint` / `pnpm typecheck` | ESLint; strict TypeScript (client, server, tests). |
| `pnpm format` / `pnpm format:check` | Prettier. |
| `pnpm test` / `pnpm test:coverage` | Vitest (unit, Socket.io integration, jsdom + axe) with coverage thresholds. |
| `pnpm test:e2e` | Playwright, every project (desktop, mobile, TikTok, phone live). |
| `pnpm test:e2e:desktop` | Projects `chromium` and `tiktok` (overlay/console, simulated chat). |
| `pnpm test:e2e:mobile` | Pixel 7 and iPhone 14: web game and phone live (`mobile-pixel`, `mobile-iphone`, `tiktok-mobile-pixel`, `tiktok-mobile-iphone`). |
| `pnpm test:load` | Load: 25 CONTEST duels (50 sockets) against `BASE_URL`. |
| `pnpm docs:screenshots` | Regenerates `docs/screenshots/` from the built app. |
| `pnpm docs:links` | Checks that every relative Markdown link points at an existing file (and heading). |
| `pnpm data:wikipedia` | (Re)builds the bank from Wikipedia/Commons/Wikidata (`--offline`: from the cache). |
| `pnpm data:validate` | Validates `data/questions.json` and prints per-language statistics. |
| `pnpm data:import` / `pnpm db:migrate` | JSON → SQLite import; migrations. |
| `pnpm db:backup` / `pnpm db:restore` | SQLite backup and restore. |
| `pnpm brand` | Regenerates logo, favicons, icons and social images from code. |
| `pnpm check:no-tiktok` | Builds and starts the game **without** the optional `tiktok-live-connector` package. |

## Architecture

```mermaid
flowchart LR
  subgraph Browsers
    P[Web / mobile player]
    O[OBS overlay]
    C[Control console]
    A[Streamer console /?mode=admin]
    M[Phone live /?mode=mobile-live]
  end
  subgraph Node server
    H[Express 5<br/>HTTP + /img]
    S[Socket.io /game]
    R[RoomManager<br/>in memory]
    E[Pure engine<br/>reduce / tick]
    Q[QueueManager<br/>matchmaking]
    T[TikTokService<br/>connector + backoff]
  end
  P -- HTTP / WebSocket --> H & S
  O -- read-only WebSocket --> S
  C -- WebSocket --> S
  A -- HTTP bearer ADMIN_TOKEN --> H
  M -- HTTP + WebSocket --> H & S
  H --> R
  S --> R
  Q --> R
  R --> E
  T -- A-D answers --> R
  TT[(TikTok Live chat)] --> T
  R --> DB[(SQLite<br/>sessions, matches, scores)]
  E --> QB[(data/questions.json)]
  H -- proxy --> WM[(Wikimedia Commons)]
```

A match is a room; `RoomManager` applies events to the pure engine (`server/game/engine.ts`), runs its effects (persistence, timers) and broadcasts a personalized `ROOM_STATE` snapshot to each participant. The client applies **no** game rule.

## Folder layout

```text
client/                 React 19 + Zustand
  views/                Home, lobby, question, reveal, article, results, leaderboard,
                        matchmaking, overlay, control console, streamer console (AdminView),
                        phone live (MobileLiveView)
  components/           Shell, modals, buttons, logo, images…
  i18n/                 fr.ts (reference), en.ts, ar.ts, language switcher
  lib/ store/ styles/   API, realtime, stores, CSS tokens
server/
  game/                 Pure engine: engine, scoring, state-machine, questions
  rooms/ matchmaking/   RoomManager, codes; QueueManager
  realtime/             Socket.io gateway, payloads
  http/                 Routes (sessions, game, admin, health, social)
  images/               /img proxy, cache, tokens
  persistence/ db/      SQLite (better-sqlite3), in-memory fallback, migrations
  security/             Tokens, room tokens, rate limiting
  tiktok/               Parser, connector, live/fake adapters, service, wiring
shared/                 Types, Zod schemas, protocol, languages
data/                   questions.json (versioned), database and caches (ignored)
scripts/                Wikipedia generator, validation, import, brand, load, e2e, doc links
tests/                  unit, integration, client, data, Playwright e2e
docs/                   Guides (fr/, en/), technical references and screenshots
deploy/                 Caddyfile
```

## Protocol (overview)

- **HTTP** (`/api`): `POST /sessions`, `GET|PATCH /me`, `GET /config`, `POST /rooms`, `POST /solo`, `POST|DELETE /queue`, `GET /leaderboard`, `GET /health`; admin: `POST /tiktok/rooms`, `GET /admin/tiktok`, `POST /admin/tiktok/chat` (simulated chat), `POST /admin/rooms/:code/close`.
- **Socket.io** (`/game`) — client → server: `ROOM_JOIN`, `ROOM_LEAVE`, `LOBBY_READY`, `GAME_START`, `ANSWER`, `CONTINUE`, `HOST_PAUSE`, `HOST_RESUME`, `HOST_SKIP`, `HOST_MANUAL_ANSWER`, `HOST_CLOSE`, `SMALL_ROOM_VOTE`; server → client: `SESSION_READY`, `ROOM_STATE`, `PLAYER_LOCKED`, `TIMER_SYNC`, `MATCH_FOUND`, `SMALL_ROOM_PROPOSAL`, `QUEUE_STATE`, `CONTROL_READY`, `ROOM_CLOSED`, `SESSION_REPLACED`, `ERROR`.
- Phases: `LOBBY → COUNTDOWN → QUESTION → REVEAL → ARTICLE → (LEVEL_COMPLETE) → … → MATCH_OVER`, plus `PAUSED` and `CLOSED`.

Full contract: [PROTOCOL.md](../PROTOCOL.md). Data model: [DATA-MODEL.md](../DATA-MODEL.md).

## Add an interface language

1. `shared/languages.ts`: add the code to `LANGUAGES` and `TRANSLATED_LANGUAGES`, its direction and its name.
2. `client/i18n/<code>.ts`: translate every key from `fr.ts` (types reject a missing key) and register it in `client/i18n/index.ts`.
3. Fonts: add a self-hosted OFL font if the script requires it (never a CDN).
4. Content: `pnpm data:wikipedia` generates `translations.<code>` from that language’s Wikipedia and Wikidata, then `pnpm data:validate`.
5. Tests: add the language to the i18n and e2e lists (`tests/e2e/play-modes.spec.ts`).

## Tests and CI

Vitest coverage thresholds (blocking, [TESTING.md](../TESTING.md) §13): engine `server/game/**` 95%; `server/**` 80%; `client/**` 70% (branches, lines, functions).

E2E runs against the **built server** (`pnpm build`): a web server with TikTok off (port 3100) and a `TIKTOK_ADAPTER=fake` server (port 3101). Against an existing deployment: `E2E_BASE_URL=https://… E2E_TIKTOK_BASE_URL=https://… E2E_ADMIN_TOKEN=… pnpm exec playwright test`. A local “production” pass (`NODE_ENV=production`, https via `scripts/e2e/tls-proxy.mjs`) is described in [TESTING.md](../TESTING.md).

Every commit checks both modes: the web game **without** TikTok and TikTok Live with simulated chat, including phone live. `pnpm check:no-tiktok` builds and starts the game **without** the optional `tiktok-live-connector` package and checks `/api/health`, `/readyz` and `/metrics`.

```bash
pnpm lint && pnpm typecheck && pnpm format:check && pnpm docs:links && pnpm data:validate && pnpm test:coverage && pnpm build
pnpm test:e2e
RATE_LIMIT=off pnpm start &
BASE_URL=http://localhost:3000 pnpm test:load
```

**GitHub Actions CI** ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)):

- `secrets` — gitleaks;
- `verify` — format, documentation links, lint, types, data, tests with coverage, `pnpm audit --prod`, build, `check:no-tiktok`;
- `e2e` — desktop + TikTok (overlay/console);
- `e2e-mobile` — Pixel 7 + iPhone 14 (web game and phone live);
- `docker` — default image (without the connector) and `WITH_TIKTOK=true` image.

## Conventions

No game rule in the client; a test for every behaviour; one product decision = one entry in [DECISIONS.md](../DECISIONS.md); no new dependency without justification; no HTML in articles; never a secret in the repository; never invented content.
