# Configuration reference

[Français](../fr/configuration.md) · [Index](../README.en.md)

Copy [`.env.example`](../../.env.example) to `.env` (never committed). The server **refuses to start** in production if a required value is missing or too weak, listing the problems **without printing secrets**. This table covers the variables read by `server/config.ts` and `.env.example`.

| Variable | Default | Role |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` turns on every validation. |
| `PORT` | `3000` | HTTP and Socket.io port. |
| `PUBLIC_ORIGIN` | — | Exact public origin; on Render, `RENDER_EXTERNAL_URL` is used automatically when this is unset; also used for `og:image`. |
| `DATABASE_PATH` | `data/encycla.db` | SQLite database (in-memory fallback if unavailable). |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`. |
| `IMAGE_CACHE_DIR` | `data/image-cache` | Disk cache for Commons images of the `/img` proxy; empty string = memory only. |
| `IMAGE_CACHE_MAX_MB` | `512` | Maximum size of that cache, in MiB. |
| `BACKUP_DIR` | `backups/` next to the database | Automatic hot SQLite backups (D-119). Set but empty: disabled. |
| `BACKUP_INTERVAL_HOURS` | `6` | Interval (`0`: no periodic backup). Integer between 0 and 720. |
| `BACKUP_KEEP` | `28` | Backups kept (rotation), from 1 to 1000. |
| `IMAGE_TOKEN_SECRET` | *(generated)* | Key for `/img/…` links (≥ 32 characters). Empty: generated once in the database directory (`data/image-token.secret`, mode 600). **Secret.** |
| `ADMIN_TOKEN` | — | Admin routes and streamer consoles. Required in production, at least **32** random characters (`openssl rand -hex 32`). Outside production, at least 16 characters; the `change-me` placeholder is tolerated and **disables** admin routes. **Secret.** |
| `TRUST_PROXY` | `false` | `false`: no trusted proxy; `true`: exactly one proxy; or a hop count (1–10). |
| `RATE_LIMIT` | enabled (any value other than `off`) | `off` for load tests and e2e only; **refused in production**. Not listed in `.env.example`. |
| `TIKTOK_ENABLED` | `false` | `true` to enable TikTok mode. |
| `TIKTOK_ADAPTER` | `tikrelay` | `tikrelay` (hosted, recommended), `fake` (tests), or `live` (legacy AGPL adapter). |
| `TIKTOK_USERNAME` | — | Default live to follow (optional: each room can name its live). TikTok handle: letters, digits, `.` or `_`. |
| `TIKRELAY_API_KEY` | — | Server-side TikRelay key; required if TikTok is enabled with the `tikrelay` adapter. **Server secret.** |
| `TIKTOK_SESSION_COOKIE` | — | Cookie required only by the legacy `live` adapter. **Secret.** |
| `TIKTOK_SIGN_API_KEY` | — | Optional Euler Stream key (signature-service quotas). **Secret.** |
| `DOMAIN` | — | Domain served by Caddy (`docker compose --profile proxy`). |
| `STATIC_DIR` | `dist/client` | Directory of the already-built client files. Rarely needed. Not listed in `.env.example`. |

Docker **build** variable (not a Node process variable): `WITH_TIKTOK=true` includes the AGPL connector in the image (absent by default).

In development, if `ADMIN_TOKEN` is empty or `change-me`, admin routes stay disabled. Full validation rules: [DEPLOYMENT.md §6.1](../DEPLOYMENT.md) and `server/config.ts`.
