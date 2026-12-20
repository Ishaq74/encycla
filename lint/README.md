# Lint — qualité statique du code

Ce dossier centralise la configuration ESLint d’Encycla, sa documentation et les règles de maintenance.

## Fichiers

- `eslint.config.js` : configuration ESLint Flat Config (ESLint 9).
- Ce README : périmètre, règles actives et procédure de maintenance.

## Exécuter

Depuis la racine du dépôt :

```bash
pnpm lint
```

Le script `lint` de `package.json` appelle explicitement cette configuration avec `eslint --config lint/eslint.config.js .`. La CI utilise la même commande via `pnpm run lint`. Il ne doit pas exister de deuxième configuration ESLint à la racine.

## Périmètre et règles

La configuration applique les règles recommandées d’ESLint et TypeScript-ESLint, ainsi que :

- environnements navigateur et Node pour les fichiers JavaScript/TypeScript ;
- règles React Hooks : règles des hooks bloquantes, dépendances d’effets en avertissement ;
- `no-console` en avertissement, désactivé pour les scripts et le point d’entrée serveur ;
- variables inutilisées en avertissement, avec préfixe `_` autorisé pour les éléments volontairement ignorés ;
- `no-undef` désactivé pour éviter les faux positifs avec TypeScript ;
- exclusion des artefacts générés : `dist`, `node_modules`, couverture et résultats Playwright.

Les avertissements ne sont pas transformés silencieusement en erreurs : toute évolution de sévérité doit être volontaire et validée sur l’ensemble du dépôt.

## Modifier les règles

1. Vérifier si une règle recommandée existe déjà dans ESLint ou TypeScript-ESLint.
2. Préférer une règle ciblée à une désactivation globale.
3. Documenter ici toute nouvelle règle structurante ou toute exception.
4. Exécuter `pnpm lint`, `pnpm typecheck`, `pnpm format:check` et les tests pertinents.
5. Garder les commandes locales et CI identiques.

Dépendances associées : `eslint`, `@eslint/js`, `typescript-eslint`, `globals` et `eslint-plugin-react-hooks` (déclarées dans `package.json` et verrouillées dans `pnpm-lock.yaml`).
