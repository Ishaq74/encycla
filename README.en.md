<p align="center">
  <img src="public/brand/encycla-logo-on-light.png" alt="Encycla MindMaze" width="420">
</p>

<p align="center">
  <strong>The visual encyclopaedia game.</strong> Identify the subject of the photo, answer before time runs out, then read the story behind the image.
</p>

<p align="center">
  <a href="https://github.com/polbotweb/encycla/actions/workflows/ci.yml"><img src="https://github.com/polbotweb/encycla/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <img src="https://img.shields.io/badge/licence-MIT-blue" alt="MIT licence">
  <img src="https://img.shields.io/badge/node-22-339933" alt="Node 22">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/languages-fr%20%7C%20en%20%7C%20ar-8b5cf6" alt="fr, en, ar">
</p>

<p align="center"><a href="README.md">Version française</a> · <a href="docs/README.en.md">Documentation index</a></p>

![Home on desktop](docs/screenshots/desktop-fr-home.png)

---

## What is Encycla?

**Encycla MindMaze** is a real-time multiplayer visual quiz. Each question shows a real Wikimedia Commons photo (an animal, a flag, a monument, a planet, a dish…) and four answers. After each question, the matching Wikipedia article is shown: you play, then you learn.

- **3,329 questions** in **23 categories** (including Dogs & Cats, Arab & Islamic Monuments, World Dishes, Cities, Painters), all generated from Wikipedia, Wikidata and Wikimedia Commons, with author, licence and revision permalink; **no invented content**.
- **Three languages**: French (default), English and Arabic (right-to-left layout).
- **Without TikTok**: solo, private room, public matchmaking, on desktop and on mobile.
- **With TikTok Live**: viewers of **any live** answer `A`, `B`, `C` or `D` in chat — from a PC with OBS, or from a phone only.
- **The server is authoritative**: score, time, lives and the correct answer are computed on the server. The correct answer is never sent before the reveal.

The game works **with and without TikTok**. TikTok is off by default (`TIKTOK_ENABLED=false`) and then does not appear anywhere.

|                | CLASSIC                                    | SUBJECT     | CONTEST     |
| -------------- | ------------------------------------------ | ----------- | ----------- |
| Levels         | 10                                         | 1           | 1           |
| Questions      | 20 per level                               | 20          | 10          |
| Web players    | 1 to 8                                     | 1 to 8      | exactly 2   |
| TikTok players | up to 100                                  | up to 100   | not offered |
| Categories     | all                                        | one, chosen | all         |
| Lives          | 3 (refilled each level in solo)            | 3           | none        |
| Difficulty     | progressive (Novice → Adventurer → Wizard) | chosen      | Adventurer  |

---

## Documentation table of contents

Full guides (each mode has its own file). French by default, English alongside.

| Guide                                                           | Français                                                   | English                                                    |
| --------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| Player (web, mobile, PWA, solo, room, online, languages, voice) | [docs/fr/joueur.md](docs/fr/joueur.md)                     | [docs/en/player.md](docs/en/player.md)                     |
| TikTok Live from a PC, with OBS                                 | [docs/fr/tiktok-obs.md](docs/fr/tiktok-obs.md)             | [docs/en/tiktok-obs.md](docs/en/tiktok-obs.md)             |
| TikTok Live from a phone                                        | [docs/fr/tiktok-telephone.md](docs/fr/tiktok-telephone.md) | [docs/en/tiktok-phone.md](docs/en/tiktok-phone.md)         |
| Streamer console and control console                            | [docs/fr/console-streamer.md](docs/fr/console-streamer.md) | [docs/en/streamer-console.md](docs/en/streamer-console.md) |
| Self-hosting and deployment                                     | [docs/fr/hebergement.md](docs/fr/hebergement.md)           | [docs/en/hosting.md](docs/en/hosting.md)                   |
| Configuration (environment variables)                           | [docs/fr/configuration.md](docs/fr/configuration.md)       | [docs/en/configuration.md](docs/en/configuration.md)       |
| Developer guide                                                 | [docs/fr/developpeur.md](docs/fr/developpeur.md)           | [docs/en/developer.md](docs/en/developer.md)               |
| Editorial pipeline (questions)                                  | [docs/fr/contenu.md](docs/fr/contenu.md)                   | [docs/en/content.md](docs/en/content.md)                   |
| Troubleshooting and FAQ                                         | [docs/fr/depannage.md](docs/fr/depannage.md)               | [docs/en/troubleshooting.md](docs/en/troubleshooting.md)   |
| Security                                                        | [docs/fr/securite.md](docs/fr/securite.md)                 | [docs/en/security.md](docs/en/security.md)                 |
| Contributing                                                    | [CONTRIBUTING.md](CONTRIBUTING.md)                         | [CONTRIBUTING.en.md](CONTRIBUTING.en.md)                   |
| Changelog                                                       | [CHANGELOG.md](CHANGELOG.md)                               | [CHANGELOG.en.md](CHANGELOG.en.md)                         |
| `docs/` index                                                   | [docs/README.md](docs/README.md)                           | [docs/README.en.md](docs/README.en.md)                     |

Technical references: [specification](docs/SPECIFICATION.md), [protocol](docs/PROTOCOL.md), [data model](docs/DATA-MODEL.md), [TikTok](docs/TIKTOK.md), [deployment](docs/DEPLOYMENT.md), [security](docs/SECURITY.md), [testing](docs/TESTING.md), [UI/UX](docs/UI-UX.md), [ADR](docs/ADR.md), [126 decisions](docs/DECISIONS.md), [licences](docs/LICENSES.md).

---

## Quick start

### Play

Open the server address, choose the language, enter a display name (no account). Then **Solo CLASSIC** / **Solo SUBJECT**, **Create a private room**, **Join with a code**, or **Play online**.

Guide: [docs/en/player.md](docs/en/player.md).

### Run a TikTok Live from a PC

1. `TIKTOK_ENABLED=true` and an `ADMIN_TOKEN` (see [configuration](docs/en/configuration.md)).
2. Open `/?mode=admin`, unlock, create the room for the live `@`.
3. Paste the overlay link into an OBS Browser source (1080×1920 or 1920×1080).
4. Drive the match from the control console (`/?mode=control…`). Viewers comment `A`–`D`.

Guide: [docs/en/tiktok-obs.md](docs/en/tiktok-obs.md).

### Run a TikTok Live from a phone

Open `/?mode=mobile-live` in the phone’s browser, unlock with the `ADMIN_TOKEN`, connect the live `@`, then share that screen in a TikTok live (if the account allows it).

Guide: [docs/en/tiktok-phone.md](docs/en/tiktok-phone.md).

### Host

```bash
git clone https://github.com/polbotweb/encycla.git && cd encycla
cp .env.example .env
# NODE_ENV=production, PUBLIC_ORIGIN=https://<domain>, ADMIN_TOKEN, DOMAIN, TRUST_PROXY=true
docker compose --profile proxy up -d --build
```

Guide: [docs/en/hosting.md](docs/en/hosting.md). Variables: [docs/en/configuration.md](docs/en/configuration.md).

### Develop

```bash
pnpm install --frozen-lockfile && cp .env.example .env
pnpm run dev            # client http://localhost:5173 + server http://localhost:3000
```

Prerequisites: Node.js 22, pnpm 10.28 (`corepack enable`). Guide: [docs/en/developer.md](docs/en/developer.md). Contributing: [CONTRIBUTING.en.md](CONTRIBUTING.en.md).

### Add questions

Only French Wikipedia article **titles** are chosen (`scripts/wikimedia/seeds/`). Everything else comes from Wikipedia, Wikidata and Commons: `pnpm data:wikipedia`, then `pnpm data:validate`.

Guide: [docs/en/content.md](docs/en/content.md).

---

## Screenshots

| Home                                          | Question                                              | Article                                             | Results                                                       |
| --------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| ![Home](docs/screenshots/desktop-fr-home.png) | ![Question](docs/screenshots/desktop-fr-question.png) | ![Article](docs/screenshots/desktop-fr-article.png) | ![Duel results](docs/screenshots/desktop-fr-duel-results.png) |

| OBS overlay                                                         | Control console                                            | Phone live                                                         |
| ------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Overlay](docs/screenshots/desktop-fr-tiktok-overlay-question.png) | ![Console](docs/screenshots/desktop-fr-tiktok-control.png) | ![Phone live](docs/screenshots/mobile-fr-tiktok-live-question.png) |

| Arabic (RTL)                                         | Mobile                                                          |
| ---------------------------------------------------- | --------------------------------------------------------------- |
| ![Arabic home](docs/screenshots/desktop-ar-home.png) | ![Question on a phone](docs/screenshots/mobile-fr-question.png) |

Screenshots are taken from the built app (`pnpm docs:screenshots`). The headless browser often has no voices: the console may then show “This browser has no speech-synthesis voices”.

---

## Quality

Strict TypeScript, 521 Vitest tests, 64 Playwright tests (desktop, Pixel 7, iPhone 14, simulated TikTok, phone live, voice), build and startup checked without the TikTok package (`pnpm check:no-tiktok`), load test, `pnpm audit --prod`, full CI. Both modes (with and without TikTok) are checked on every commit.

Assumed v1 limits: a single instance, rooms mainly in memory (web rooms less than 10 minutes old may be restored after a restart, D-117; not TikTok rooms), in-memory rate limiting, unofficial TikTok connector.

---

## Licences and credits

- **Code**: [MIT](LICENSE), © 2026 Ishaq74 and the Encycla contributors.
- **Questions and articles**: Wikipedia (fr, en, ar) under **CC BY-SA 4.0**, Wikidata labels under CC0; revision permalink per question and language ([CREDITS.md](CREDITS.md)).
- **Images**: Wikimedia Commons, per-file licence (CC0, public domain, CC BY, CC BY-SA), credit shown under each image and listed in `CREDITS.md`.
- **Encycla mark**: original logo and icons generated by `pnpm brand`.
- **Fonts**: Merriweather, Inter, Noto Sans Arabic, Noto Naskh Arabic (SIL Open Font License).
- **TikTok connector** (optional): `tiktok-live-connector`, **AGPL-3.0-only**, not in the default image.
- **Sounds**: synthesised in WebAudio, no audio files.

Details: [docs/LICENSES.md](docs/LICENSES.md). Log: [CHANGELOG.en.md](CHANGELOG.en.md).
