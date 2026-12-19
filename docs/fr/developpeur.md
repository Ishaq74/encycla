# Guide du développeur

[English](../en/developer.md) · [Index](../README.md)

Environnement local, architecture, scripts, tests, CI et conventions. Pour contribuer : [CONTRIBUTING.md](../../CONTRIBUTING.md). Pour le contenu : [Pipeline éditorial](contenu.md). Références longues : [PROTOCOL.md](../PROTOCOL.md), [DATA-MODEL.md](../DATA-MODEL.md), [TESTING.md](../TESTING.md), [ADR.md](../ADR.md).

## Prérequis

- Node.js **22**, pnpm **10.28** (`corepack enable`), Git.

```bash
git clone https://github.com/polbotweb/encycla.git && cd encycla
pnpm install --frozen-lockfile
cp .env.example .env
pnpm run dev
```

Le client Vite est sur `http://localhost:5173` (proxy `/api` et `/socket.io`). Le serveur est sur `http://localhost:3000`. Les migrations et la synchronisation des questions s’appliquent au démarrage.

## Scripts

| Script | Rôle |
| --- | --- |
| `pnpm dev` | Client Vite + serveur `tsx watch`. |
| `pnpm build` | Client (Vite, assets précompressés) + serveur (bundle esbuild `dist/server/index.js`). |
| `pnpm start` | Serveur de production depuis `dist/`. |
| `pnpm lint` / `pnpm typecheck` | ESLint ; TypeScript strict (client, serveur, tests). |
| `pnpm format` / `pnpm format:check` | Prettier. |
| `pnpm test` / `pnpm test:coverage` | Vitest (unitaires, intégration Socket.io, jsdom + axe) avec seuils de couverture. |
| `pnpm test:e2e` | Playwright, tous les projets (bureau, mobiles, TikTok, live téléphone). |
| `pnpm test:e2e:desktop` | Projets `chromium` et `tiktok` (overlay/console, chat simulé). |
| `pnpm test:e2e:mobile` | Pixel 7 et iPhone 14 : jeu web et live téléphone (`mobile-pixel`, `mobile-iphone`, `tiktok-mobile-pixel`, `tiktok-mobile-iphone`). |
| `pnpm test:load` | Charge : 25 duels CONTEST (50 sockets) contre `BASE_URL`. |
| `pnpm docs:screenshots` | Régénère `docs/screenshots/` depuis l’application construite. |
| `pnpm docs:links` | Vérifie que chaque lien relatif des fichiers Markdown pointe vers un fichier (et une ancre) existants. |
| `pnpm data:wikipedia` | (Re)génère la banque depuis Wikipédia/Commons/Wikidata (`--offline` : depuis le cache). |
| `pnpm data:validate` | Valide `data/questions.json` et affiche les statistiques par langue. |
| `pnpm data:import` / `pnpm db:migrate` | Import JSON → SQLite ; migrations. |
| `pnpm db:backup` / `pnpm db:restore` | Sauvegarde et restauration SQLite. |
| `pnpm brand` | Régénère logo, favicons, icônes et images sociales depuis le code. |
| `pnpm check:no-tiktok` | Construit et lance le jeu **sans** le paquet optionnel `tiktok-live-connector`. |

## Architecture

```mermaid
flowchart LR
  subgraph Navigateurs
    P[Joueur web / mobile]
    O[Overlay OBS]
    C[Console de jeu]
    A[Console streamer /?mode=admin]
    M[Live téléphone /?mode=mobile-live]
  end
  subgraph Serveur Node
    H[Express 5<br/>HTTP + /img]
    S[Socket.io /game]
    R[RoomManager<br/>en mémoire]
    E[Moteur pur<br/>reduce / tick]
    Q[QueueManager<br/>matchmaking]
    T[TikTokService<br/>connecteur + backoff]
  end
  P -- HTTP / WebSocket --> H & S
  O -- WebSocket lecture seule --> S
  C -- WebSocket --> S
  A -- HTTP bearer ADMIN_TOKEN --> H
  M -- HTTP + WebSocket --> H & S
  H --> R
  S --> R
  Q --> R
  R --> E
  T -- réponses A-D --> R
  TT[(Chat TikTok Live)] --> T
  R --> DB[(SQLite<br/>sessions, matchs, scores)]
  E --> QB[(data/questions.json)]
  H -- proxy --> WM[(Wikimedia Commons)]
```

Une partie est un salon ; le `RoomManager` applique les événements au moteur pur (`server/game/engine.ts`), exécute ses effets (persistance, minuteries) et diffuse un instantané `ROOM_STATE` personnalisé à chaque participant. Le client n’applique **aucune** règle de jeu.

## Structure des dossiers

```text
client/                 React 19 + Zustand
  views/                Accueil, lobby, question, révélation, article, résultats, classement,
                        matchmaking, overlay, console de jeu, console streamer (AdminView),
                        live téléphone (MobileLiveView)
  components/           Shell, modales, boutons, logo, images…
  i18n/                 fr.ts (référence), en.ts, ar.ts, sélecteur
  lib/ store/ styles/   API, temps réel, stores, tokens CSS
server/
  game/                 Moteur pur : engine, scoring, state-machine, questions
  rooms/ matchmaking/   RoomManager, codes ; QueueManager
  realtime/             Passerelle Socket.io, charges utiles
  http/                 Routes (sessions, jeu, admin, santé, social)
  images/               Proxy /img, cache, jetons
  persistence/ db/      SQLite (better-sqlite3), repli mémoire, migrations
  security/             Jetons, jetons de room, rate limiting
  tiktok/               Parseur, connecteur, adaptateurs réel/simulé, service, câblage
shared/                 Types, schémas Zod, protocole, langues
data/                   questions.json (versionné), base et caches (ignorés)
scripts/                Générateur Wikipédia, validation, import, marque, charge, e2e, liens docs
tests/                  unitaires, intégration, client, données, e2e Playwright
docs/                   Guides (fr/, en/), références techniques et captures
deploy/                 Caddyfile
```

## Protocole (aperçu)

- **HTTP** (`/api`) : `POST /sessions`, `GET|PATCH /me`, `GET /config`, `POST /rooms`, `POST /solo`, `POST|DELETE /queue`, `GET /leaderboard`, `GET /health` ; admin : `POST /tiktok/rooms`, `GET /admin/tiktok`, `POST /admin/tiktok/chat` (chat simulé), `POST /admin/rooms/:code/close`.
- **Socket.io** (`/game`) — client → serveur : `ROOM_JOIN`, `ROOM_LEAVE`, `LOBBY_READY`, `GAME_START`, `ANSWER`, `CONTINUE`, `HOST_PAUSE`, `HOST_RESUME`, `HOST_SKIP`, `HOST_MANUAL_ANSWER`, `HOST_CLOSE`, `SMALL_ROOM_VOTE` ; serveur → client : `SESSION_READY`, `ROOM_STATE`, `PLAYER_LOCKED`, `TIMER_SYNC`, `MATCH_FOUND`, `SMALL_ROOM_PROPOSAL`, `QUEUE_STATE`, `CONTROL_READY`, `ROOM_CLOSED`, `SESSION_REPLACED`, `ERROR`.
- Phases : `LOBBY → COUNTDOWN → QUESTION → REVEAL → ARTICLE → (LEVEL_COMPLETE) → … → MATCH_OVER`, plus `PAUSED` et `CLOSED`.

Contrat complet : [PROTOCOL.md](../PROTOCOL.md). Modèle de données : [DATA-MODEL.md](../DATA-MODEL.md).

## Ajouter une langue d’interface

1. `shared/languages.ts` : ajouter le code à `LANGUAGES` et `TRANSLATED_LANGUAGES`, sa direction et son nom.
2. `client/i18n/<code>.ts` : traduire toutes les clés de `fr.ts` (le typage refuse une clé manquante) et l’enregistrer dans `client/i18n/index.ts`.
3. Polices : ajouter une police OFL auto-hébergée si l’écriture l’exige (jamais de CDN).
4. Contenu : `pnpm data:wikipedia` génère `translations.<code>` depuis la Wikipédia et Wikidata de cette langue, puis `pnpm data:validate`.
5. Tests : ajouter la langue aux listes des tests d’i18n et des e2e (`tests/e2e/play-modes.spec.ts`).

## Tests et CI

Seuils de couverture Vitest (bloquants, [TESTING.md](../TESTING.md) §13) : moteur `server/game/**` 95 % ; `server/**` 80 % ; `client/**` 70 % (branches, lignes, fonctions).

Les e2e tournent contre le **serveur construit** (`pnpm build`) : un serveur web sans TikTok (port 3100) et un serveur `TIKTOK_ADAPTER=fake` (port 3101). Contre un déploiement existant : `E2E_BASE_URL=https://… E2E_TIKTOK_BASE_URL=https://… E2E_ADMIN_TOKEN=… pnpm exec playwright test`. Une passe « production » locale (`NODE_ENV=production`, https via `scripts/e2e/tls-proxy.mjs`) est décrite dans [TESTING.md](../TESTING.md).

Chaque commit vérifie les deux modes : jeu web **sans** TikTok et live TikTok en chat simulé, y compris le live téléphone. `pnpm check:no-tiktok` construit et lance le jeu **sans** le paquet optionnel `tiktok-live-connector` et vérifie `/api/health`, `/readyz` et `/metrics`.

```bash
pnpm lint && pnpm typecheck && pnpm format:check && pnpm docs:links && pnpm data:validate && pnpm test:coverage && pnpm build
pnpm test:e2e
RATE_LIMIT=off pnpm start &
BASE_URL=http://localhost:3000 pnpm test:load
```

**CI GitHub Actions** ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)) :

- `secrets` — gitleaks ;
- `verify` — format, liens de documentation, lint, types, données, tests avec couverture, `pnpm audit --prod`, build, `check:no-tiktok` ;
- `e2e` — bureau + TikTok (overlay/console) ;
- `e2e-mobile` — Pixel 7 + iPhone 14 (jeu web et live téléphone) ;
- `docker` — image par défaut (sans le connecteur) et image `WITH_TIKTOK=true`.

## Conventions

Jamais de règle de jeu dans le client ; un test pour chaque comportement ; une décision produit = une entrée dans [DECISIONS.md](../DECISIONS.md) ; pas de nouvelle dépendance sans justification ; pas de HTML dans les articles ; jamais de secret dans le dépôt ; jamais de contenu inventé.
