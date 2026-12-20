# Security (guide)

[Français](../fr/securite.md) · [Index](../README.en.md)

Operational summary. The threat model, headers, privacy and the production checklist are in [SECURITY.md](../SECURITY.md).

## Server authority and anti-cheat

- The client only sends **intentions** (`ANSWER` with the chosen index). Score, response time (server clock), lives and ranking are computed on the server; the client has no game rule.
- `correctIndex` is never sent before the `REVEAL` phase. Images go through `/img/<token>` (ephemeral per-round token), with no filename or credit before the reveal; EXIF metadata is stripped.
- One answer per question, locked; duplicates, late answers and stale phase tokens are rejected.
- Sessions: random tokens, stored as SHA-256 in SQLite, fixed 30-day lifetime, sent as `Authorization: Bearer` or `handshake.auth.token`. No session cookie. A client-supplied `playerId` is never trusted. On the client, the token is in `localStorage` under `encycla.session.v1`.

## Consoles and overlay

The `/?mode=admin` and `/?mode=mobile-live` pages require the `ADMIN_TOKEN`, pasted into the page and **never stored**. The overlay and the control console use room-specific tokens in the URL **fragment** (`#token=…`, D-76): they never reach the HTTP server or its logs, and they are revoked when the room is closed. The overlay is read-only.

## Inputs and rate limits

Every HTTP request and every Socket.io event is validated with Zod. Web display names and TikTok display names are normalized (control characters stripped).

Caps (D-118, `server/security/limits.ts`), per minute unless noted:

| Budget | Value |
| --- | --- |
| Anonymous API / IP | 120 |
| API per session | 120 |
| API ceiling / IP | 1,200 |
| Session creation / IP | 30 |
| Admin (and TikTok room creation) / IP | 30 |
| `/img` images / IP | 1,200 |
| `ROOM_JOIN` / player and / IP | 10 / 60 |
| Socket.io connections / IP | 120 |
| Other socket events | 10/s, burst 20 |

`RATE_LIMIT=off` is refused in production. Behind a reverse proxy, set `TRUST_PROXY`.

## Headers and client

Strict CSP (`default-src 'self'`, no `unsafe-inline` or `unsafe-eval`), HSTS, Permissions-Policy. No CDN. No `dangerouslySetInnerHTML`. Wikipedia articles are **plain text**.

## Secrets

Never in the repository (gitleaks in CI), never prefixed `VITE_` (they would leak into the client bundle), never in logs. Typical secrets: `ADMIN_TOKEN`, `IMAGE_TOKEN_SECRET`, `TIKTOK_SESSION_COOKIE`, `TIKTOK_SIGN_API_KEY`. See [Configuration](configuration.md).

`GET /metrics` is protected by `Authorization: Bearer` + `ADMIN_TOKEN`.

## Container

The image runs as a non-root user, on a read-only filesystem (volumes for the database and the image cache), with no Linux capabilities, and a healthcheck on `GET /readyz`. The default image **does not include** the TikTok connector (AGPL). Details: [DEPLOYMENT.md](../DEPLOYMENT.md), [LICENSES.md](../LICENSES.md).

## Dependency audit

CI runs `pnpm audit --prod`. At-risk versions are fixed by an upgrade or `pnpm.overrides` (documented in [SECURITY.md](../SECURITY.md), December 2026 note: `engine.io`, `socket.io-adapter`, `ws`, and in dev `cross-spawn`). No silent ignore.

## Privacy

No advertising identifier, no tracking cookie. Access logs are JSON, with a request id and the route **group** (never the raw path, the query or a persisted IP), with no cookie or token. TikTok comments are not stored beyond the match.
