# TikTok LIVE integration — implementation status

## Product target

Run an Encycla game on TikTok LIVE from one iPhone:

1. The creator opens Encycla's mobile Control page and creates a room.
2. The creator opens the public portrait Stage page.
3. TikTok LIVE shares the iPhone screen, if the creator's account has the screen-sharing / Mobile Gaming source.
4. Viewers answer by posting `A`, `B`, `C` or `D` in the LIVE chat.
5. A server-side chat adapter normalizes the comments; the room runtime applies answers through the authoritative game engine.

No PC, OBS, second phone, TikTok session cookie or administrator secret should be required in the iPhone browser.

## Implemented in this branch

### Provider-neutral intake

- `server/tiktok/adapter.ts`: server-side read-only provider contract.
- `server/tiktok/types.ts`: normalized chat event and connection status types.
- `server/tiktok/answer-parser.ts`: strict A/B/C/D parser.
- `server/tiktok/answer-router.ts`: question-phase gate, stale-event rejection, one-answer-per-viewer-per-question lock, provider-event deduplication, capacity check and display-name sanitization.
- TikTok's stable external viewer ID is resolved through `players.findByProviderExternal('tiktok', externalId)`; it is not used as the local Encycla player primary key.

### Room runtime and HTTP endpoints

- `server/rooms/TikTokRoomManager.ts`: in-memory TikTok room runtime backed by the existing pure game engine, phase timers, score persistence and chat-comment ingestion entry point.
- `server/http/tiktok-rooms.ts`: protected room creation, public Stage snapshot, token-protected Control snapshot and control actions.
- `server/index.ts`: starts and closes the room manager with the Express server.
- TikTok rooms support CLASSIC and SUBJECT (only when the selected category has 20 approved questions), up to 100 viewers and a 10–30 second question timer.

### Mobile pages

- `/?mode=control`: mobile-first room creation and control page.
- `/?mode=control&room=ROOMCODE`: room control. The control token is kept in `sessionStorage`, never put in the URL.
- `/?mode=stage&room=ROOMCODE`: public, portrait Stage view. It polls the public snapshot and shows questions, reveal/article and leaderboard.
- The Stage route contains no control token and no admin secret.

### Creation credential

Configure `TIKTOK_CONTROL_PASSWORD` on the server with a long random value. The Control page submits it over HTTPS only when creating a room. It is separate from `ADMIN_TOKEN`; the admin token is never sent to the browser. The room-specific `controlToken` returned by the server is stored in browser session storage.

Do not deploy over plain HTTP. Do not copy `ADMIN_TOKEN`, TikTok cookies or a TikTok `sessionid` into the browser.

## Critical limitation: no live provider is connected yet

This branch **does not yet connect to TikTok's chat**. The room manager exposes `setConnectionState(roomCode, connected)` and `ingestComment(roomCode, comment)` for a server-side adapter, but no concrete provider implementation is wired into `server/index.ts`.

Consequences:

- The Control page correctly displays **CHAT HORS LIGNE**.
- The engine correctly refuses to start a TikTok room while the chat provider is offline (`TIKTOK_NOT_CONNECTED`).
- The Stage can display a room in its lobby, but a real live game cannot start until issue #2 selects a provider and issue #4 wires it to the room manager.
- The Stage/Control UI and room APIs have automated tests; no physical iPhone or real TikTok LIVE test has been performed.

## Provider decision is intentionally open

TikTok's public developer documentation describes webhooks, but does not document a general-purpose real-time LIVE chat event feed. Check the current event inventory before claiming official LIVE chat support:

- https://developers.tiktok.com/doc/webhooks-overview
- https://developers.tiktok.com/docs/en/webhooks-events

Community clients such as `tiktok-live-connector` can read public LIVE chat through TikTok's internal Webcast websocket, but they are unofficial reverse-engineering projects and explicitly warn that protocol changes can break them. The npm package currently lists AGPL-3.0-only licensing. This repository has no declared license, so this dependency has not been added before a licensing decision.

References:
- https://www.npmjs.com/package/tiktok-live-connector
- https://github.com/zerodytrash/TikTok-Live-Connector
- https://ttlc.docs.isaackogan.com/

Issue #2 must decide the provider after a legal/licensing review and a real LIVE test. Do not assume official TikTok API access exists.

## Required next work

1. #2 — choose and secure a chat provider; verify it on a real public LIVE.
2. #4 — add the concrete adapter and wire its connection state and normalized comments into `TikTokRoomManager`.
3. #7 — deploy the Node server and database to a public HTTPS origin with persistent storage.
4. #1 and #8 — test the iPhone screen-sharing route against the actual TikTok account and run a complete LIVE acceptance test.

## Integration contract

A provider implementation should:

- connect server-side by creator `@username` without asking the iPhone browser for a cookie;
- call `setConnectionState(roomCode, true/false)` as the connection changes;
- forward normalized comments to `ingestComment(roomCode, comment)`;
- provide a stable provider user ID and a unique message ID when available;
- reconnect with bounded backoff and report offline status;
- remain read-only (no chat messages, gifts or moderation actions).

## Security rules

- Provider credentials stay server-side; never expose them in HTML, JavaScript bundles, API payloads or logs.
- The MVP is read-only.
- Do not persist raw chat text unless a documented product requirement needs it.
- Process answers only during `QUESTION`.
- Treat `A`, `B`, `C` and `D` as exact single-letter commands (case-insensitive, surrounding whitespace ignored).
- The first valid answer from a viewer locks that viewer for the current question.
- Deduplicate provider event IDs and reject comments received before the current question started.
- Never send the correct answer to the Stage before the server enters `REVEAL`.
