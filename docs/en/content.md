# Editorial pipeline (questions)

[Français](../fr/contenu.md) · [Index](../README.en.md)

Content is **never written by hand**. Only **French Wikipedia article titles** are chosen (seeds in `scripts/wikimedia/seeds/`). Everything else is fetched live:

- answer = title of the French article (qualifier in parentheses removed);
- explanation = first sentence of that article, verbatim;
- article body = introduction, whole sentences;
- image = lead image (fallback: Wikidata P18), only if the file lives on Wikimedia Commons under CC0, public domain, CC BY or CC BY-SA;
- author, licence, file page = Commons metadata;
- source = permalink + revision id;
- distractors = other real subjects of the same kind, preferably from the same group;
- English and Arabic translations = that language’s Wikipedia and Wikidata (never a French fallback).

Anything doubtful is dropped (and listed in `data/sources/report.json`), never edited by hand.

## Generate and validate

```bash
pnpm data:wikipedia                 # online: polite API, cache in data/cache/
pnpm data:wikipedia -- --offline    # from the existing cache
pnpm data:wikipedia -- --refresh    # force a refetch
pnpm data:wikipedia -- --lang=fr -- --cap=150
pnpm data:validate                  # data/questions.json + per-language statistics
```

After a regeneration: review `data/sources/report.json` (dropped titles, close distractor or image pairs), then `pnpm test`, and commit `data/questions.json`, `data/sources/report.json` and `CREDITS.md`.

The versioned bank has **3,329** questions in **23** categories (EN 3,320, AR 3,264). A category is open in SUBJECT only if it has **at least 100 questions** in the chosen language; all 23 categories clear that threshold in fr, en and ar.

## Add questions to a category

1. Open the seed file: `scripts/wikimedia/seeds/` (`nature.ts`, `world.ts`, `culture.ts`, `society.ts`, `themes.ts`).
2. Add **exact** article titles (separated by `;`) in the matching group (`group`, `question`, `alt`). The `alt` must never contain the answer.
3. Run `pnpm data:wikipedia`.
4. Read the report, validate, test, commit.

Internal category identifiers (keys in `CATEGORY_VALUES` / `SEEDS`) are in English, for example `Dogs & Cats`, `Fauna`, `Arab & Islamic Monuments`. Display labels (fr/en/ar) live in `client/i18n/`.

## Add a category

1. `shared/schemas.ts`: add the value to `CATEGORY_VALUES`.
2. `client/i18n/fr.ts`, `en.ts`, `ar.ts`: key `category.<Value>`.
3. `scripts/wikimedia/seeds/`: create the groups and register them in `seeds/index.ts`.
4. Generate and validate. Aim for **115+** questions per language to stay above the SUBJECT threshold of 100.

Legacy identifiers `Dogs` and `Cats` are still accepted and mapped to `Dogs & Cats` (`LEGACY_CATEGORIES`, D-124).

## Editorial rules

- Accepted image licences: CC0, public domain, CC BY, CC BY-SA; anything else is dropped automatically.
- Distractors: real subjects of the same kind, preferably from the same group, never the same entity. A subject of the same taxonomic genus (P171) is only used as a last resort, and at most one (D-120). Two near-duplicate images (dHash) are never offered together.
- Translations: the real name in that language, otherwise the scientific name, otherwise the original name, otherwise no question in that language.
- No invented subjects, no hand-written questions.

Details: [DATA-MODEL.md](../DATA-MODEL.md), [LICENSES.md](../LICENSES.md), [DECISIONS.md](../DECISIONS.md) (D-80 to D-124).
