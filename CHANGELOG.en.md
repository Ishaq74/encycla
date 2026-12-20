# Changelog

[Français](CHANGELOG.md)

The package stays at `0.0.0`: this log follows the decisions ([DECISIONS.md](docs/DECISIONS.md), D-01 to D-126) and commits on `main`, not a semantic-versioning scheme.

## 2026-12-02

- **Leftover cleanup** (D-126): removed `GEMINI_API_KEY`, the prototype question extractor and archive, the `questions_pending` table, and unused dependencies or symbols.
- **TikTok Live from a phone** (D-125): single page `/?mode=mobile-live`, protected by `ADMIN_TOKEN`, hideable touch controls, screen wake lock, 9:16 frame, fr/en/ar and RTL, Pixel 7 and iPhone 14 e2e tests.
- **Audit fixes**: `pnpm.overrides` for `engine.io` 6.6.13, `socket.io-adapter` 2.5.9 and `ws` 8.23.1 (GHSA-v775-f652-7rv6, GHSA-37g9-w4hg-h9qr); `cross-spawn` 7.1.2 in dev.
- **Documentation**: per-mode guides (`docs/fr/`, `docs/en/`), README as a hub, `CONTRIBUTING.md`, this log, relative-link checks (`pnpm docs:links`).

## 2026-11-25

- **Six new categories**, then the **Dogs & Cats** merge (D-122, D-124): Arab and Islamic monuments, world dishes, cities, painters, more inventions and writers; dog and cat breeds form one category (150 questions in fr and en, 141 in ar). Bank: **3,329** questions, **23** categories.
- **Observability** (D-123): JSON access logs with `X-Request-Id`, `GET /healthz` and `GET /readyz` probes, Prometheus `GET /metrics` protected by `ADMIN_TOKEN`.
- **More robust TikTok connector** (D-121): connect timeout, slower retry if the live looks offline, redacted errors, `msgId` deduplication, `pnpm check:no-tiktok` script.
- **Look-alike answers and images** (D-120): same taxonomic genus only as a last resort; perceptual hash so two near-identical pictures are never offered together.

## 2026-11-18

- Hot SQLite backups with rotation and verified restore (D-119).
- Per-route and per-session rate limits, suited to shared IPs (D-118).
- In-progress web rooms less than 10 minutes old survive a restart (D-117); TikTok rooms are not restored.
- Signed, opaque `/img` tokens that remain valid after a restart (D-116).
- Automatic voice through the browser’s speech synthesis, with no fallback to another language (D-115).
- End-to-end tests of both modes (web without TikTok, live with simulated chat), including Pixel 7 and iPhone 14 (D-114).
- Streamer console `/?mode=admin` and following **any live** (D-113), simulated chat (`TIKTOK_ADAPTER=fake`).
- Encycla mark built from code, _maskable_ icons, `og:image` (D-111); original-name rules (D-109, D-110, D-112).

## 2026-11-16

- Interface in French, English and Arabic (RTL), room language and language-partitioned matchmaking.
- Wikipedia / Wikidata / Wikimedia Commons question generator; SUBJECT threshold of 100 questions per language.
- Player client, OBS overlay, control console, matchmaking queue, server-side engine and rooms.
- Optional TikTok connector, production build, Docker, CI, security headers, load test.

## 2026-10-22

- First commit of the project (initial decisions D-01 and following).
