# Canonical source and migration provenance

The canonical Encycla repository is **Ishaq74/encycla**. The production branch is **main**.

The codebase imported for this migration was the public `polbotweb/encycla` mainline at the reviewed commit `02dfb36e0b9937eb86c2cdcb3fc3b23fb45f923d`. Its Git history contains the current canonical `Ishaq74/main` base commit `14d23b42552d368ac66b9ade3f03b03437aee87b` as an ancestor, followed by 81 additional commits. The import preserves the common history.

## Scope of the imported mainline

The imported version replaces the early prototype UI with the mature React client/server architecture, server-authoritative game engine, Socket.IO real-time transport, persistent SQLite room snapshots, matchmaking, reconnect handling, operational metrics, backup tooling, image proxy/cache, security limits, three-language UI (French, English and Arabic), mobile-first TikTok Live screen, streamer console, OBS overlay, accessibility checks, E2E tests, and Docker/Caddy deployment.

## Licensing and provider boundaries

- Encycla source code is MIT. Preserve the copyright and license notice.
- Wikipedia-derived question text and article excerpts retain CC BY-SA attribution and source revision links. Wikidata labels are CC0. Commons images retain their individual licenses, author credits and file-page links. Keep `CREDITS.md` and `docs/LICENSES.md` with the question bank.
- The legacy `tiktok-live-connector` remains optional, non-official and AGPL-3.0-only. It is not enabled in the default deployment.
- A hosted TikTok chat adapter must keep API credentials on the server, filter test/sample messages, and never turn sample traffic into game votes.

## Production rule

Only `Ishaq74/encycla:main` is the production source. Development branches and pull requests are temporary integration mechanisms, not production deployments. Do not deploy the former `polbotweb/encycla` repository as a separate application.
