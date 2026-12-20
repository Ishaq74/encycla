# Encycla documentation

[Index français](README.md) · [Main README](../README.en.md)

**Guides** (French by default, English alongside) explain each way to play or operate the game. Technical files at the root of `docs/` remain the detailed reference (specification, protocol, data model, and so on).

## Guides (English)

| Guide | Contents |
| --- | --- |
| [Player guide](en/player.md) | Web, desktop and mobile, PWA, solo, private room, online, categories, languages and RTL, accessibility and voice. |
| [TikTok Live from a PC (OBS)](en/tiktok-obs.md) | Overlay, control console, voice and audio capture, simulated chat. |
| [TikTok Live from a phone](en/tiktok-phone.md) | `/?mode=mobile-live` page, step by step, controls, limits. |
| [Streamer console](en/streamer-console.md) | Reference for `/?mode=admin`, overlay, control console, admin API. |
| [Self-hosting](en/hosting.md) | Docker, Compose, Caddy, probes, metrics, backups, updates. |
| [Configuration](en/configuration.md) | Environment-variable table. |
| [Developer guide](en/developer.md) | Setup, architecture, scripts, tests, CI. |
| [Editorial pipeline](en/content.md) | Wikipedia / Wikidata / Commons, adding a category, licences. |
| [Troubleshooting and FAQ](en/troubleshooting.md) | Common issues (startup, WebSocket, images, 429, TikTok). |
| [Security](en/security.md) | Server authority, tokens, rate limits, secrets, audit. |

French guides live in [`docs/fr/`](fr/joueur.md).

## Repository root

| Document | Contents |
| --- | --- |
| [README.md](../README.md) | French hub: overview, screenshots, quick start, table of contents. |
| [README.en.md](../README.en.md) | English hub. |
| [CONTRIBUTING.en.md](../CONTRIBUTING.en.md) | How to contribute ([Français](../CONTRIBUTING.md)). |
| [CHANGELOG.en.md](../CHANGELOG.en.md) | Change log ([Français](../CHANGELOG.md)). |
| [CREDITS.md](../CREDITS.md) | Question and image credits. |
| [LICENSE](../LICENSE) | MIT licence for the code. |
| [`.env.example`](../.env.example) | Configuration template. |

## Technical references

These documents are mostly in French and remain the source of truth for the contract and the decisions.

| Document | Contents |
| --- | --- |
| [SPECIFICATION.md](SPECIFICATION.md) | Rules, modes, phases, scores, matchmaking, TikTok. |
| [PROTOCOL.md](PROTOCOL.md) | HTTP and Socket.io contract, errors, sequences. |
| [DATA-MODEL.md](DATA-MODEL.md) | SQLite schema, question format, translations. |
| [TIKTOK.md](TIKTOK.md) | Connector, any live, simulated chat, live checklist. |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Local, production, Docker, TLS, backups, runbook. |
| [SECURITY.md](SECURITY.md) | Threats, authentication, CSP, secrets, privacy. |
| [TESTING.md](TESTING.md) | Test pyramid, required cases, coverage, CI. |
| [UI-UX.md](UI-UX.md) | Screens, tokens, accessibility, overlay, console, RTL. |
| [ADR.md](ADR.md) | Architecture decisions. |
| [DECISIONS.md](DECISIONS.md) | 126 explicit decisions and accepted debts. |
| [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) | Phases and exit criteria. |
| [LICENSES.md](LICENSES.md) | Licences for the code, content, fonts and the TikTok connector. |

Screenshots: [`docs/screenshots/`](screenshots/). Regenerate them with `pnpm docs:screenshots`. Check relative links with `pnpm docs:links`.
