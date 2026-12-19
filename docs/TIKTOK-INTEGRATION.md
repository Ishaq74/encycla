# TikTok LIVE integration — implementation status

## Product target

Run an Encycla game on TikTok LIVE from one iPhone:

1. The creator opens Encycla's mobile control page and creates a TikTok room.
2. The creator opens the public portrait Stage page.
3. TikTok LIVE shares the iPhone screen (availability of the screen-sharing / Mobile Gaming source must be verified for the creator's account).
4. Viewers answer by posting `A`, `B`, `C` or `D` in the LIVE chat.
5. The hosted Encycla server receives the public chat events and applies answers through the authoritative game engine.

No PC, OBS, second phone, TikTok session cookie or administrator secret should be required in the iPhone browser.

## Current repository state

The repository contains a pure game engine and an HTTP session/health server. It does not yet contain a room runtime, a WebSocket gateway, a TikTok provider, a Stage page or a mobile Control page.

The code added in this branch is a provider-neutral foundation only:

- `server/tiktok/adapter.ts`: server-side adapter contract.
- `server/tiktok/types.ts`: normalized chat event and connection status types.
- `server/tiktok/answer-parser.ts`: strict A/B/C/D parser.
- `server/tiktok/answer-router.ts`: phase gate, stale-event rejection, one-answer-per-viewer-per-question lock, provider-event deduplication and room-capacity check.
- `tests/tiktok/*`: deterministic tests for the parser and router.

The router does not connect to TikTok and does not create game rooms. A future room runtime must resolve `viewer.externalId` through `players.findByProviderExternal('tiktok', externalId)` or create a new persisted TikTok player with a server-generated local UUID when the viewer does not yet have a local player record. It must then dispatch `PLAYER_JOIN` with that local player id before dispatching `ANSWER`. Never use the external TikTok id as the internal player primary key.

## Provider decision is intentionally open

The community package `tiktok-live-connector` is an unofficial reverse-engineering client for TikTok's internal Webcast push service. It can expose public chat messages from a creator username, but its own project warns that this is not a production-ready API and that the protocol can change without notice.

At the time this note was written, npm listed version 2.6.0 under the `AGPL-3.0-only` license. The project currently has no declared repository license. Adding this package as a runtime dependency may create licensing obligations that should be reviewed before adoption.

Therefore this branch does not add the dependency or claim that TikTok chat is connected. Issue #2 must decide the provider after a legal/licensing review and a real LIVE test. An adapter implementation can then be added without changing the game engine or answer parser.

References:

- https://www.npmjs.com/package/tiktok-live-connector
- https://github.com/zerodytrash/TikTok-Live-Connector
- https://ttlc.docs.isaackogan.com/
- https://developers.tiktok.com/doc/webhooks-overview

## Important implementation rules

- Provider credentials stay server-side; never expose them in HTML, JavaScript bundles, API payloads or logs.
- The MVP is read-only. Do not send chat messages, gifts or moderation actions.
- Use the stable provider user identifier, not the mutable display name, for player identity.
- Do not persist raw chat text unless a documented product requirement needs it.
- Process answers only during `QUESTION`.
- Treat `A`, `B`, `C` and `D` as exact single-letter commands (case-insensitive, surrounding whitespace ignored).
- The first valid answer from a viewer locks that viewer for the current question.
- Deduplicate provider event ids and reject comments received before the current question started.
- Never send the correct answer to the Stage before the server enters `REVEAL`.
