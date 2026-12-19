# Pipeline éditorial (questions)

[English](../en/content.md) · [Index](../README.md)

Le contenu n’est **jamais écrit à la main**. Seuls les **titres d’articles** de Wikipédia en français sont choisis (graines dans `scripts/wikimedia/seeds/`). Tout le reste est récupéré en direct :

- réponse = titre de l’article français (qualificatif entre parenthèses retiré) ;
- explication = première phrase de cet article, mot pour mot ;
- corps de l’article = introduction, phrases entières ;
- image = image d’entête (repli : Wikidata P18), uniquement si le fichier est sur Wikimedia Commons sous CC0, domaine public, CC BY ou CC BY-SA ;
- auteur, licence, page du fichier = métadonnées Commons ;
- source = permalien + identifiant de révision ;
- distracteurs = d’autres vrais sujets du même type, de préférence du même groupe ;
- traductions anglaise et arabe = Wikipédia et Wikidata de ces langues (jamais de français de secours).

Tout ce qui est douteux est écarté (et listé dans `data/sources/report.json`), jamais corrigé à la main.

## Générer et valider

```bash
pnpm data:wikipedia                 # en ligne : API polie, cache dans data/cache/
pnpm data:wikipedia -- --offline    # depuis le cache déjà présent
pnpm data:wikipedia -- --refresh    # forcer le rechargement
pnpm data:wikipedia -- --lang=fr -- --cap=150
pnpm data:validate                  # data/questions.json + statistiques par langue
```

Après une régénération : relire `data/sources/report.json` (titres écartés, paires de distracteurs ou d’images proches), puis `pnpm test`, et commiter `data/questions.json`, `data/sources/report.json` et `CREDITS.md`.

La banque versionnée compte **3 329** questions dans **23** catégories (EN 3 320, AR 3 264). Une catégorie n’est ouverte en SUBJECT que si elle a **au moins 100 questions** dans la langue choisie ; les 23 catégories passent ce seuil en fr, en et ar.

## Ajouter des questions à une catégorie

1. Ouvrir le fichier de graines : `scripts/wikimedia/seeds/` (`nature.ts`, `world.ts`, `culture.ts`, `society.ts`, `themes.ts`).
2. Ajouter des titres d’articles **exacts** (séparés par `;`) dans le groupe adapté (`group`, `question`, `alt`). L’`alt` ne doit jamais contenir la réponse.
3. Lancer `pnpm data:wikipedia`.
4. Lire le rapport, valider, tester, commiter.

Les identifiants internes des catégories (clés de `CATEGORY_VALUES` / `SEEDS`) sont en anglais, par exemple `Dogs & Cats`, `Fauna`, `Arab & Islamic Monuments`. Les libellés affichés (fr/en/ar) sont dans `client/i18n/`.

## Ajouter une catégorie

1. `shared/schemas.ts` : ajouter la valeur à `CATEGORY_VALUES`.
2. `client/i18n/fr.ts`, `en.ts`, `ar.ts` : clé `category.<Valeur>`.
3. `scripts/wikimedia/seeds/` : créer les groupes et les enregistrer dans `seeds/index.ts`.
4. Générer et valider. Viser **115+** questions par langue pour rester au-dessus du seuil SUBJECT de 100.

Les anciennes identités `Dogs` et `Cats` sont encore acceptées et converties vers `Dogs & Cats` (`LEGACY_CATEGORIES`, D-124).

## Règles éditoriales

- Licences d’images acceptées : CC0, domaine public, CC BY, CC BY-SA ; le reste est écarté automatiquement.
- Distracteurs : de vrais sujets du même type, de préférence du même groupe, jamais la même entité. Un sujet du même genre taxonomique (P171) n’est proposé qu’en dernier recours, et au plus un (D-120). Deux images trop proches (dHash) ne sont jamais proposées ensemble.
- Traductions : nom réel dans la langue, sinon nom scientifique, sinon nom d’origine, sinon pas de question dans cette langue.
- Aucun sujet inventé, aucune question rédigée à la main.

Détails : [DATA-MODEL.md](../DATA-MODEL.md), [LICENSES.md](../LICENSES.md), [DECISIONS.md](../DECISIONS.md) (D-80 à D-124).
