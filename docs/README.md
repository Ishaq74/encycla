# Documentation d’Encycla

[English index](README.en.md) · [README principal](../README.md)

Les **guides** (français par défaut, anglais en regard) expliquent chaque façon de jouer ou d’exploiter le jeu. Les fichiers techniques à la racine de `docs/` restent la référence détaillée (spécification, protocole, modèle de données, etc.).

## Guides (français)

| Guide | Contenu |
| --- | --- |
| [Guide du joueur](fr/joueur.md) | Web, ordinateur et mobile, PWA, solo, salon privé, en ligne, catégories, langues et RTL, accessibilité et voix. |
| [Live TikTok depuis un PC (OBS)](fr/tiktok-obs.md) | Overlay, console de jeu, voix et capture audio, chat simulé. |
| [Live TikTok depuis un téléphone](fr/tiktok-telephone.md) | Page `/?mode=mobile-live`, pas à pas, commandes, limites. |
| [Console streamer](fr/console-streamer.md) | Référence de `/?mode=admin`, overlay, console de jeu, API admin. |
| [Auto-hébergement](fr/hebergement.md) | Docker, Compose, Caddy, sondes, métriques, sauvegardes, mises à jour. |
| [Déploiement Render](fr/render.md) | Blueprint canonique, disque persistant, secrets, santé, sauvegardes et recette de production. |
| [Configuration](fr/configuration.md) | Table des variables d’environnement. |
| [Guide du développeur](fr/developpeur.md) | Installation, architecture, scripts, tests, CI. |
| [Pipeline éditorial](fr/contenu.md) | Wikipédia / Wikidata / Commons, ajouter une catégorie, licences. |
| [Dépannage et FAQ](fr/depannage.md) | Problèmes fréquents (démarrage, WebSocket, images, 429, TikTok). |
| [Sécurité](fr/securite.md) | Autorité serveur, jetons, limites de débit, secrets, audit. |

[English guides](en/player.md) live in `docs/en/`.

## À la racine du dépôt

| Document | Contenu |
| --- | --- |
| [README.md](../README.md) | Présentation, captures, démarrage rapide, table des matières. |
| [README.en.md](../README.en.md) | English hub. |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Comment contribuer ([English](../CONTRIBUTING.en.md)). |
| [CHANGELOG.md](../CHANGELOG.md) | Journal des changements ([English](../CHANGELOG.en.md)). |
| [CREDITS.md](../CREDITS.md) | Crédits des questions et des images. |
| [LICENSE](../LICENSE) | Licence MIT du code. |
| [`.env.example`](../.env.example) | Modèle de configuration. |

## Références techniques

Ces documents sont principalement en français et restent la source de vérité pour le contrat et les décisions.

| Document | Contenu |
| --- | --- |
| [SPECIFICATION.md](SPECIFICATION.md) | Règles, modes, phases, scores, matchmaking, TikTok. |
| [PROTOCOL.md](PROTOCOL.md) | Contrat HTTP et Socket.io, erreurs, séquences. |
| [DATA-MODEL.md](DATA-MODEL.md) | Schéma SQLite, format des questions, traductions. |
| [TIKTOK.md](TIKTOK.md) | Connecteur, n’importe quel live, chat simulé, checklist de live. |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Local, production, Docker, TLS, sauvegardes, runbook. |
| [SECURITY.md](SECURITY.md) | Menaces, authentification, CSP, secrets, vie privée. |
| [TESTING.md](TESTING.md) | Pyramide de tests, cas obligatoires, couverture, CI. |
| [UI-UX.md](UI-UX.md) | Écrans, tokens, accessibilité, overlay, console, RTL. |
| [ADR.md](ADR.md) | Décisions d’architecture. |
| [DECISIONS.md](DECISIONS.md) | 126 décisions explicites et dettes assumées. |
| [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) | Phases et critères de sortie. |
| [LICENSES.md](LICENSES.md) | Licences du code, du contenu, des polices et du connecteur TikTok. |

Captures d’écran : [`docs/screenshots/`](screenshots/). Les régénérer avec `pnpm docs:screenshots`. Vérifier les liens relatifs : `pnpm docs:links`.
