# Référence de configuration

[English](../en/configuration.md) · [Index](../README.md)

Copier [`.env.example`](../../.env.example) en `.env` (jamais commité). Le serveur **refuse de démarrer** en production si une valeur requise manque ou est trop faible, en listant les problèmes **sans afficher les secrets**. Cette table reprend les variables lues par `server/config.ts` et `.env.example`.

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` active toutes les validations. |
| `PORT` | `3000` | Port HTTP et Socket.io. |
| `PUBLIC_ORIGIN` | — | Origine publique exacte ; en production Render peut utiliser `RENDER_EXTERNAL_URL` automatiquement ; sert aussi à `og:image`. |
| `DATABASE_PATH` | `data/encycla.db` | Base SQLite (repli mémoire si indisponible). |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`. |
| `IMAGE_CACHE_DIR` | `data/image-cache` | Cache disque des images Commons du proxy `/img` ; chaîne vide = mémoire seule. |
| `IMAGE_CACHE_MAX_MB` | `512` | Taille maximale de ce cache, en Mo. |
| `BACKUP_DIR` | `backups/` à côté de la base | Sauvegardes SQLite automatiques à chaud (D-119). Définie mais vide : désactivées. |
| `BACKUP_INTERVAL_HOURS` | `6` | Intervalle (`0` : pas de sauvegarde périodique). Entier entre 0 et 720. |
| `BACKUP_KEEP` | `28` | Sauvegardes gardées (rotation), de 1 à 1000. |
| `IMAGE_TOKEN_SECRET` | *(généré)* | Clé des liens `/img/…` (≥ 32 caractères). Vide : générée une fois dans le dossier de la base (`data/image-token.secret`, mode 600). **Secret.** |
| `ADMIN_TOKEN` | — | Routes admin et consoles streamer. Requis en production, **32** caractères aléatoires minimum (`openssl rand -hex 32`). Hors production, au moins 16 caractères ; le placeholder `change-me` est toléré et **désactive** les routes admin. **Secret.** |
| `TRUST_PROXY` | `false` | `false` : pas de proxy de confiance ; `true` : exactement un proxy ; ou un nombre de sauts (1–10). |
| `RATE_LIMIT` | activé (toute valeur autre que `off`) | `off` pour les tests de charge et e2e uniquement ; **refusé en production**. Non listé dans `.env.example`. |
| `TIKTOK_ENABLED` | `false` | `true` pour activer le mode TikTok. |
| `TIKTOK_ADAPTER` | `tikrelay` | `tikrelay` (hébergé, recommandé), `fake` (tests) ou `live` (adaptateur historique AGPL). |
| `TIKTOK_USERNAME` | — | Live suivi par défaut (facultatif : chaque room peut nommer son live). Pseudo TikTok : lettres, chiffres, `.` ou `_`. |
| `TIKRELAY_API_KEY` | — | Clé serveur TikRelay ; requise si TikTok est activé avec l'adaptateur `tikrelay`. **Secret serveur.** |
| `TIKTOK_SESSION_COOKIE` | — | Cookie requis uniquement avec l'adaptateur historique `live`. **Secret.** |
| `TIKTOK_SIGN_API_KEY` | — | Clé Euler Stream facultative (quotas du service de signature). **Secret.** |
| `DOMAIN` | — | Domaine servi par Caddy (`docker compose --profile proxy`). |
| `STATIC_DIR` | `dist/client` | Répertoire des fichiers du client déjà construits. Rarement nécessaire. Non listé dans `.env.example`. |

Variable de **build** Docker (pas une variable du processus Node) : `WITH_TIKTOK=true` inclut le connecteur AGPL dans l’image (absent par défaut).

En développement, si `ADMIN_TOKEN` est vide ou vaut `change-me`, les routes admin restent désactivées. Toutes les règles de validation : [DEPLOYMENT.md §6.1](../DEPLOYMENT.md) et `server/config.ts`.
