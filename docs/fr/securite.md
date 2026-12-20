# Sécurité (guide)

[English](../en/security.md) · [Index](../README.md)

Synthèse opérationnelle. Le modèle de menace, les en-têtes, la vie privée et la checklist de mise en production sont dans [SECURITY.md](../SECURITY.md).

## Autorité serveur et anti-triche

- Le client n’envoie que des **intentions** (`ANSWER` avec l’index choisi). Score, temps de réponse (horloge serveur), vies et classement sont calculés côté serveur ; le client n’a aucune règle de jeu.
- `correctIndex` n’est jamais envoyé avant la phase `REVEAL`. Les images passent par `/img/<jeton>` (jeton éphémère par manche), sans nom de fichier ni crédit avant la révélation ; les métadonnées EXIF sont retirées.
- Une seule réponse par question, verrouillée ; doublons, réponses tardives et jetons de phase périmés sont refusés.
- Sessions : jetons aléatoires, stockés en SHA-256 dans SQLite, durée 30 jours fixe, transmis par `Authorization: Bearer` ou `handshake.auth.token`. Aucun cookie de session. Un `playerId` fourni par le client n’est jamais cru. Côté client, le jeton est dans `localStorage` sous `encycla.session.v1`.

## Consoles et overlay

Les pages `/?mode=admin` et `/?mode=mobile-live` exigent l’`ADMIN_TOKEN`, collé dans la page et **jamais enregistré**. L’overlay et la console de jeu utilisent des jetons propres à la room, placés dans le **fragment** de l’URL (`#token=…`, D-76) : ils n’atteignent pas le serveur HTTP ni ses journaux, et sont révoqués à la fermeture du salon. L’overlay est en lecture seule.

## Entrées et limites de débit

Toutes les requêtes HTTP et tous les événements Socket.io sont validés avec Zod. Pseudos web et pseudos TikTok sont normalisés (caractères de contrôle retirés).

Plafonds (D-118, `server/security/limits.ts`), par minute sauf mention :

| Budget | Valeur |
| --- | --- |
| API anonyme / IP | 120 |
| API par session | 120 |
| Plafond API / IP | 1 200 |
| Création de session / IP | 30 |
| Admin (et création de room TikTok) / IP | 30 |
| Images `/img` / IP | 1 200 |
| `ROOM_JOIN` / joueur et / IP | 10 / 60 |
| Connexions Socket.io / IP | 120 |
| Autres événements socket | 10/s, rafale 20 |

`RATE_LIMIT=off` est refusé en production. Derrière un reverse proxy, régler `TRUST_PROXY`.

## En-têtes et client

CSP stricte (`default-src 'self'`, pas de `unsafe-inline` ni `unsafe-eval`), HSTS, Permissions-Policy. Aucun CDN. Aucun `dangerouslySetInnerHTML`. Les articles Wikipédia sont du **texte brut**.

## Secrets

Jamais dans le dépôt (gitleaks en CI), jamais préfixés `VITE_` (ils fuiraient dans le bundle client), jamais dans les journaux. Secrets typiques : `ADMIN_TOKEN`, `IMAGE_TOKEN_SECRET`, `TIKTOK_SESSION_COOKIE`, `TIKTOK_SIGN_API_KEY`. Voir [Configuration](configuration.md).

`GET /metrics` est protégé par `Authorization: Bearer` + `ADMIN_TOKEN`.

## Conteneur

L’image tourne en utilisateur non-root, système de fichiers en lecture seule (volumes pour la base et le cache d’images), sans capacités Linux, avec un healthcheck sur `GET /readyz`. L’image par défaut **n’inclut pas** le connecteur TikTok (AGPL). Détail : [DEPLOYMENT.md](../DEPLOYMENT.md), [LICENSES.md](../LICENSES.md).

## Audit des dépendances

La CI exécute `pnpm audit --prod`. Les versions à risque sont corrigées par mise à jour ou `pnpm.overrides` (documenté dans [SECURITY.md](../SECURITY.md), note de décembre 2026 : `engine.io`, `socket.io-adapter`, `ws`, et en dev `cross-spawn`). Pas d’ignore silencieux.

## Vie privée

Pas d’identifiant publicitaire, pas de cookie de tracking. Les journaux d’accès sont en JSON, avec un identifiant de requête, le **groupe** de route (jamais le chemin brut, la query ni l’IP persistée), sans cookie ni jeton. Les commentaires TikTok ne sont pas stockés au-delà de la partie.
