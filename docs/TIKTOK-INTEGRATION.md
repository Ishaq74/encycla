# TikTok LIVE integration — implementation status

## Product target

Run an Encycla game on TikTok LIVE from one iPhone:

1. The creator opens Encycla's mobile Control page and creates a room.
2. The creator enters the TikTok LIVE `@username` to connect the chat.
3. The creator opens the public portrait Stage page.
4. TikTok LIVE shares the iPhone screen, if the creator's account has the screen-sharing / Mobile Gaming source.
5. Viewers answer by posting `A`, `B`, `C` or `D` in the LIVE chat.
6. The hosted Encycla server receives public chat events and applies answers through the authoritative game engine.

No PC, OBS or second phone is part of the target workflow. No TikTok session cookie or administrator secret should be required in the iPhone browser.

## Implemented in this branch

### Provider-neutral intake

- `server/tiktok/adapter.ts`: server-side read-only provider contract.
- `server/tiktok/types.ts`: normalized chat event and connection status types.
- `server/tiktok/answer-parser.ts`: strict A/B/C/D parser.
- `server/tiktok/answer-router.ts`: question-phase gate, stale-event rejection, one-answer-per-viewer-per-question lock, provider-event deduplication, capacity check and display-name sanitization.
- TikTok's stable external viewer ID is resolved through `players.findByProviderExternal('tiktok', externalId)`; it is not used as the local Encycla player primary key.

### Euler Stream provider adapter

- `server/tiktok/eulerstream-adapter.ts` implements `TikTokChatAdapter` using the MIT-licensed `@eulerstream/euler-websocket-sdk`.
- Connects server-side to `wss://ws.eulerstream.com` using the creator's `@username` and the server-side `EULERSTREAM_API_KEY`.
- Requests bundled, decoded messages (`rawMessages=false`) and forwards only chat events to Encycla. Gift, like, follow and other events are ignored.
- Maps provider message ID, stable user ID, nickname and comment text into the provider-neutral event contract.
- Handles disconnects with bounded exponential reconnect; a creator who is not live is retried after a longer delay.
- Invalid authentication / permission close codes stop retrying and surface an error state.
- The API key is never sent to the browser or written into application logs.
- The adapter does not send comments, gifts or moderation commands to TikTok.

The adapter is covered by deterministic parser and fake-WebSocket tests. **It has not yet been verified against a real Euler Stream account or a real TikTok LIVE**, so the precise production event payload and availability still need the real-stream acceptance test in #8.

### Room runtime and HTTP endpoints

- `server/rooms/TikTokRoomManager.ts`: in-memory TikTok room runtime backed by the existing pure game engine, phase timers and score persistence.
- The room manager starts a provider connection for the creator username and routes normalized comments into the game.
- On provider disconnect, the room is marked chat-offline; the game cannot start while the provider is offline.
- TikTok questions stay open until the timer expires so new viewers can join and vote throughout the question.
- `server/http/tiktok-rooms.ts` exposes:
  - `POST /api/tiktok/rooms` — protected room creation;
  - `GET /api/tiktok/rooms/:code/stage` — public read-only Stage snapshot;
  - `GET /api/tiktok/rooms/:code/control` — room-token protected Control snapshot;
  - `POST /api/tiktok/rooms/:code/control` — start/pause/resume/skip/close.
- TikTok rooms support CLASSIC and SUBJECT (only when the selected category has 20 approved questions), up to 100 viewers and a 10–30 second question timer.

### Mobile pages

- `/?mode=control`: mobile-first room creation and control page.
- The creator enters:
  - the dedicated `TIKTOK_CONTROL_PASSWORD` configured on the server;
  - the TikTok creator `@username`;
  - the question timer.
- `/?mode=control&room=ROOMCODE`: room control. The control token is kept in `sessionStorage`, never put in the URL.
- `/?mode=stage&room=ROOMCODE`: public, portrait Stage view. It polls the public snapshot and shows questions, reveal/article and leaderboard.
- The Stage route contains no control token and no admin secret.

### Server environment

Configure these secrets on the server, not in the repository or browser:

- `TIKTOK_CONTROL_PASSWORD`: a long random password used only to create rooms from the Control page.
- `EULERSTREAM_API_KEY`: API key from the Euler Stream dashboard.

Keep `ADMIN_TOKEN` server-side and separate from `TIKTOK_CONTROL_PASSWORD`. Deploy only behind HTTPS before entering the room-creation password in the iPhone browser. No TikTok `sessionid` or browser cookie is required.

## Provider choice and limitations

Euler Stream is a third-party managed TikTok LIVE WebSocket provider. It is **not an official TikTok / ByteDance API and is not affiliated with TikTok**. TikTok's public developer webhooks do not document a general-purpose LIVE chat event feed; the managed provider supplies the webcast connection layer.

At the time this documentation was updated, Euler Stream's public pricing page listed a Community plan at $0 with 1,500 requests/day, 100 distinct LIVE rooms/day and 25 concurrent LIVE WebSockets. Those limits and the provider's terms can change; confirm them in the provider dashboard before production use.

References:
- Euler Stream WebSocket server: https://www.eulerstream.com/docs/api/websockets
- Euler Stream event types: https://www.eulerstream.com/docs/api/client-sdks/websocket-sdk/events
- Euler Stream pricing: https://www.eulerstream.com/pricing
- MIT WebSocket SDK: https://github.com/EulerStream/Euler-WebSocket-SDK
- TikTok developer webhooks: https://developers.tiktok.com/doc/webhooks-overview

The adapter deliberately connects only to read public LIVE chat. It does not use a creator's TikTok password, session cookie or `sessionid`.

## Important remaining validation

This branch now has the provider adapter, but a real live chat connection is not yet proven. The following still block an end-to-end release:

1. #1 — verify that the creator's TikTok account exposes screen sharing / Mobile Gaming on the actual iPhone.
2. #2 — verify Euler Stream account setup, current plan limits, payload compatibility and reconnection behavior against a real LIVE.
3. #7 — deploy the Node server and database to a public HTTPS origin with persistent storage.
4. #8 — test the complete single-iPhone workflow on a real iPhone and spectator account.

Until that acceptance test passes, do not claim that a real TikTok LIVE game is production-ready.

## Integration contract

A provider implementation must:

- connect server-side by creator `@username`;
- keep provider credentials server-side;
- report connected / reconnecting / disconnected / error states;
- forward a stable provider user ID and a unique message ID when available;
- remain read-only;
- never crash the room runtime because of malformed events.

## Security and game rules

- Provider credentials stay server-side; never expose them in HTML, JavaScript bundles, API payloads or logs.
- The iPhone Control page sends only the creator username and dedicated room-creation password over HTTPS; the Euler Stream key remains on the server.
- Do not persist raw chat text unless a documented product requirement needs it.
- Process answers only during `QUESTION`.
- Treat `A`, `B`, `C` and `D` as exact single-letter commands (case-insensitive, surrounding whitespace ignored).
- The first valid answer from a viewer locks that viewer for the current question.
- Deduplicate provider event IDs and reject comments received before the current question started.
- Keep the TikTok question open until the timer expires, allowing later viewers to join.
- Never send the correct answer to the Stage before the server enters `REVEAL`.
