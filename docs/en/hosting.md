# Self-hosting and deployment

[Français](../fr/hebergement.md) · [Index](../README.en.md)

Production guide: Docker, Compose, Caddy, backups, probes and updates. The full variable table is in [Configuration](configuration.md). The detailed runbook (stuck room, locked database, memory…) is in [DEPLOYMENT.md](../DEPLOYMENT.md).

## What you need

- A server (or VM) with **Docker**; **a single instance** (rooms and rate limiting live in memory: no horizontal auto-scaling).
- A **domain name** pointing at the server, ports **80** and **443** open if you use the Caddy profile.
- An **`ADMIN_TOKEN`**: `openssl rand -hex 32` (at least 32 random characters in production).
- An off-server **backup** destination for the SQLite database.
- For TikTok: a server-side TikRelay API key (recommended hosted adapter, no TikTok cookie). The historical AGPL connector is a separate opt-in ([LICENSES.md](../LICENSES.md) §3).

## Go live (Docker + Caddy)

```bash
git clone https://github.com/polbotweb/encycla.git && cd encycla
cp .env.example .env
# Edit: NODE_ENV=production, PUBLIC_ORIGIN=https://<domain>,
# ADMIN_TOKEN, DOMAIN, TRUST_PROXY=true
docker compose --profile proxy up -d --build
curl -s https://<domain>/api/health   # {"status":"ok",...}
docker compose logs -f encycla
```

Caddy obtains the TLS certificate automatically ([deploy/Caddyfile](../../deploy/Caddyfile)). The application container is non-root, on a read-only filesystem, with no Linux capabilities, and a healthcheck on `GET /readyz`.

## Docker only (no Caddy)

```bash
docker build -t encycla .                              # without the TikTok connector
docker build --build-arg WITH_TIKTOK=true -t encycla . # with it
docker compose up -d --build                           # application on 127.0.0.1:3000
```

Or a `docker run`:

```bash
docker run -d --env-file .env -p 127.0.0.1:3000:3000 \
  -v encycla-db:/app/data/db -e DATABASE_PATH=/app/data/db/encycla.db encycla
```

Compose volumes: SQLite database (`encycla-data`, back this up) and image cache (`encycla-image-cache`, disposable, capped by `IMAGE_CACHE_MAX_MB`).

## Without Docker (Node 22)

```bash
pnpm install --frozen-lockfile && pnpm run build
NODE_ENV=production PUBLIC_ORIGIN=https://<domain> ADMIN_TOKEN=<64 hex> TRUST_PROXY=true \
  node dist/server/index.js
```

Behind Caddy or Nginx, proxy the WebSocket for `/socket.io`. Examples: [DEPLOYMENT.md §6.3](../DEPLOYMENT.md).

## Platform (PaaS)

Any platform that runs a `Dockerfile` works if it provides: a single instance, a **persistent volume** for `DATABASE_PATH`, **WebSockets**, and the [configuration](configuration.md) variables (`PUBLIC_ORIGIN` = the public https URL, `TRUST_PROXY=true` behind the router). Recommended healthcheck: `GET /readyz` (or `GET /api/health`).

## Health, metrics and logs

| Task | How |
| --- | --- |
| Liveness | `GET /healthz` — the process responds (always 200). |
| Readiness | `GET /readyz` — questions loaded, `SELECT 1` on the database, shutdown not started; `503` otherwise. This is the Docker healthcheck. |
| Application health | `GET /api/health`: `ok`, `degraded` (database unavailable, TikTok disconnected…) or `error` (`503`). |
| Metrics | `curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<domain>/metrics` (Prometheus: requests, latency, rooms, sockets, queue, TikTok, memory). |
| Logs | JSON on standard output, no persisted IP, no cookie or token. Level: `LOG_LEVEL` (`debug`, `info`, `warn`, `error`). `X-Request-Id` identifier. |

## Backups and restore

Hot SQLite backups run automatically every `BACKUP_INTERVAL_HOURS` (default 6 h) in `BACKUP_DIR` (default: `backups/` next to the database). `BACKUP_KEEP` (default 28) files are kept by rotation. `BACKUP_INTERVAL_HOURS=0` or `BACKUP_DIR` set but empty disables the mechanism (D-119).

On demand, from a Node install:

```bash
pnpm db:backup
```

Restore, **with the server stopped**:

```bash
pnpm db:restore latest --yes
```

The command verifies the backup, keeps the previous database aside, and removes `-wal` / `-shm` files. Then copy the backup folder **off the server**.

## Updates and restart

```bash
git pull && docker compose --profile proxy up -d --build
```

Migrations and question sync run at startup. After a restart, the leaderboard is kept. In-progress web rooms less than 10 minutes old may be restored (D-117, 5 s grace); TikTok, finished or stale rooms are not (players see the restart notice). Other in-progress rooms are lost (matches marked `abandoned`).

## Enable TikTok

For the recommended hosted adapter, add secrets on the server (never in the browser):

```dotenv
TIKTOK_ENABLED=true
TIKTOK_ADAPTER=tikrelay
TIKRELAY_API_KEY=<server key>
```

No TikTok cookie or password is required. TikRelay test keys only return sample events, which Encycla discards; an active live key is required for real votes. The historical `TIKTOK_ADAPTER=live` adapter needs a session cookie and an image built with `WITH_TIKTOK=true`; it remains optional and AGPL-3.0-only. See [TIKTOK.md](../TIKTOK.md) and [LICENSES.md](../LICENSES.md).

## Close a stuck room

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  https://<domain>/api/admin/rooms/CODE/close
```

Assumed v1 limits: a single instance, rooms mainly in memory, in-memory rate limiting, unofficial TikTok connector.
