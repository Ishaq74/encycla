# Contributing to Encycla

[Français](CONTRIBUTING.md)

Thank you for wanting to improve Encycla. The game must keep working **with and without TikTok**. No secret and no invented content should enter the repository.

## Before you code

1. Read the [README](README.en.md) and the [developer guide](docs/en/developer.md).
2. Check the relevant references: rules ([SPECIFICATION.md](docs/SPECIFICATION.md)), contract ([PROTOCOL.md](docs/PROTOCOL.md)), decisions ([DECISIONS.md](docs/DECISIONS.md)), data model ([DATA-MODEL.md](docs/DATA-MODEL.md)).
3. An already settled product decision is not changed without a new entry in `docs/DECISIONS.md` (and an ADR if the architecture changes).

## Workflow

1. Fork the repository (or work on a branch of `polbotweb/encycla`), then:

   ```bash
   git clone https://github.com/polbotweb/encycla.git && cd encycla
   pnpm install --frozen-lockfile
   cp .env.example .env
   pnpm run dev
   ```

2. Create a descriptive branch.
3. Write the test first or at the same time. **Game rules stay on the server**; the client only sends intentions.
4. Check locally:

   ```bash
   pnpm lint && pnpm typecheck && pnpm format:check && pnpm docs:links && pnpm data:validate && pnpm test:coverage && pnpm build
   pnpm test:e2e
   ```

   Cover both modes when the change touches them: the web game without TikTok, and TikTok Live with simulated chat (`TIKTOK_ADAPTER=fake`), including phone live if that screen changes.

5. If the visible interface changes: `pnpm docs:screenshots` and update the matching guides under `docs/fr/` and `docs/en/`.
6. If the question bank changes: follow the [editorial pipeline](docs/en/content.md) (article titles only, `pnpm data:wikipedia`, report, `CREDITS.md`).
7. Open a pull request that describes the behaviour and the tests. Never commit `.env`, a TikTok cookie, a token, or a hand-written question.

## Conventions

- Strict TypeScript, Prettier formatting (`pnpm format`).
- One entry in [DECISIONS.md](docs/DECISIONS.md) for every product decision.
- No new dependency without justification.
- No HTML in Wikipedia articles (plain text).
- Never a `VITE_`-prefixed variable for a secret.
- Documentation: French by default, English alongside (`docs/fr/…` and `docs/en/…`, or `*.en.md` at the root). Relative links must pass `pnpm docs:links`.

## Reporting

Bugs and proposals go in the repository issues. Include the version (commit), the mode (web or TikTok), the language, and the steps to reproduce.
