# Contribuer à Encycla

[English](CONTRIBUTING.en.md)

Merci de vouloir améliorer Encycla. Le jeu doit continuer à fonctionner **avec et sans TikTok**. Aucun secret ni aucun contenu inventé ne doit entrer dans le dépôt.

## Avant de coder

1. Lire le [README](README.md) et le [guide du développeur](docs/fr/developpeur.md).
2. Consulter les documents de référence concernés : règles ([SPECIFICATION.md](docs/SPECIFICATION.md)), contrat ([PROTOCOL.md](docs/PROTOCOL.md)), décisions ([DECISIONS.md](docs/DECISIONS.md)), modèle de données ([DATA-MODEL.md](docs/DATA-MODEL.md)).
3. Une décision produit déjà tranchée ne se change pas sans une nouvelle entrée dans `docs/DECISIONS.md` (et un ADR si l’architecture change).

## Déroulement

1. Forker le dépôt (ou travailler sur une branche de `polbotweb/encycla`), puis :

   ```bash
   git clone https://github.com/polbotweb/encycla.git && cd encycla
   pnpm install --frozen-lockfile
   cp .env.example .env
   pnpm run dev
   ```

2. Créer une branche descriptive.
3. Écrire le test d’abord ou en même temps. Les **règles de jeu restent sur le serveur** ; le client n’envoie que des intentions.
4. Vérifier en local :

   ```bash
   pnpm lint && pnpm typecheck && pnpm format:check && pnpm docs:links && pnpm data:validate && pnpm test:coverage && pnpm build
   pnpm test:e2e
   ```

   Couvrir les deux modes quand le changement les touche : jeu web sans TikTok, et live TikTok en chat simulé (`TIKTOK_ADAPTER=fake`), y compris le live téléphone si l’écran change.

5. Si l’interface visible change : `pnpm docs:screenshots` et mettre à jour les guides concernés sous `docs/fr/` et `docs/en/`.
6. Si le contenu de la banque change : suivre le [pipeline éditorial](docs/fr/contenu.md) (titres d’articles seulement, `pnpm data:wikipedia`, rapport, `CREDITS.md`).
7. Ouvrir une pull request qui décrit le comportement et les tests. Ne jamais commiter `.env`, un cookie TikTok, un jeton, ou une question rédigée à la main.

## Conventions

- TypeScript strict, formatage Prettier (`pnpm format`).
- Une entrée dans [DECISIONS.md](docs/DECISIONS.md) pour chaque décision produit.
- Pas de nouvelle dépendance sans justification.
- Pas de HTML dans les articles Wikipédia (texte brut).
- Jamais de variable préfixée `VITE_` pour un secret.
- Documentation : français par défaut, version anglaise en regard (`docs/fr/…` et `docs/en/…`, ou `*.en.md` à la racine). Les liens relatifs doivent passer `pnpm docs:links`.

## Signalement

Les bugs et propositions d’évolution vont dans les _issues_ du dépôt. Indiquer la version (commit), le mode (web ou TikTok), la langue, et les étapes pour reproduire.
