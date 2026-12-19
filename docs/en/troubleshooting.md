# Troubleshooting and FAQ

[Français](../fr/depannage.md) · [Index](../README.en.md)

Common issues for players, hosts and streamers. The operations runbook (locked database, memory, stuck room) is in [DEPLOYMENT.md](../DEPLOYMENT.md).

## The server refuses to start (“Invalid configuration”)

Read the printed list (it never includes secrets). In production you need:

- an `ADMIN_TOKEN` of at least 32 random characters (`openssl rand -hex 32`);
- an exact `PUBLIC_ORIGIN` as `https://…`, with no trailing slash or path;
- no `RATE_LIMIT=off`;
- with a real TikTok connector (`TIKTOK_ENABLED=true` and `TIKTOK_ADAPTER=live`): `TIKTOK_SESSION_COOKIE`.

See [Configuration](configuration.md).

## “Disconnected” at the top right, nothing happens

The WebSocket is not getting through. Check that the proxy forwards `/socket.io` (HTTP upgrade), that `PUBLIC_ORIGIN` is **exactly** the site URL, and that `TRUST_PROXY=true` (or the correct hop count) behind a reverse proxy.

## Images do not show

The server must reach `upload.wikimedia.org` over outbound HTTPS. The `IMAGE_CACHE_DIR` cache (default `data/image-cache`, cap `IMAGE_CACHE_MAX_MB`) avoids re-downloading. Game images go through `/img/<token>`: an expired token (after the round) no longer works.

## Too many requests (429)

Caps (per minute unless noted) are in `server/security/limits.ts` (D-118, [Security](security.md)):

- anonymous API: 120/IP; API with a session: 120/session, ceiling 1,200/IP;
- session creation: 30/IP; admin: 30/IP; images: 1,200/IP;
- room join: 10/player and 60/IP; Socket.io connections: 120/IP;
- other socket events: 10/s per connection, burst 20.

A signed-in player is counted on their session, so a classroom behind one IP can play. Behind a proxy, **without** `TRUST_PROXY`, every player still shares the proxy’s IP for per-IP budgets.

Static files and `GET /api/health` (as well as `/healthz` and `/readyz`) are not rate-limited.

## The category is “Coming soon”

Fewer than 100 questions in the chosen language. Add titles and regenerate: [Editorial pipeline](content.md). The current 23 categories all clear the threshold in French, English and Arabic.

## TikTok: `CHAT OFFLINE`

Check that the live is running, the `@` entered, the dedicated-account cookie, and that the Docker image was built with `WITH_TIKTOK=true` if you use the real connector. The connector retries on its own (1 s → 30 s; slower if the live looks offline, D-121). The room pauses at the next safe moment; you resume by hand from the console or the phone page.

## TikTok: “A TikTok room is already open”

Only one TikTok room at a time. Close it from the streamer console, the control console, the phone page, or:

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  https://<domain>/api/admin/rooms/CODE/close
```

## A player reloaded the page

They return to the match (session reconnection). After the end, “Back to home” takes them out of the finished room. After a server restart, web rooms less than 10 minutes old may be restored (D-117); TikTok rooms are not.

## How can I test TikTok without an account?

```bash
TIKTOK_ENABLED=true TIKTOK_ADAPTER=fake ADMIN_TOKEN=dev-admin-token16 pnpm run dev
```

Then open `/?mode=admin` or `/?mode=mobile-live`. The console shows “Simulated chat (demo)” and an A/B/C/D simulator.

## Voice is not heard in OBS

OBS’s Browser source (CEF) often exposes no voices. Open the control console in Chrome or Edge and capture that application’s audio in OBS. Details: [TikTok Live from a PC](tiktok-obs.md).

## The phone live goes to sleep or the screen share is black

The `/?mode=mobile-live` page must stay in the **foreground**. The screen wake lock only holds while the tab is visible. See [TikTok Live from a phone](tiktok-phone.md).

## `pnpm audit` reports a vulnerability

CI runs `pnpm audit --prod`. Fixes go through an upgrade or a documented `pnpm.overrides` in [SECURITY.md](../SECURITY.md), not a silent ignore.
