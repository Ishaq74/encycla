# Auto-hébergement et déploiement

[English](../en/hosting.md) · [Index](../README.md)

Guide de mise en production : Docker, Compose, Caddy, sauvegardes, sondes et mises à jour. La table complète des variables est dans [Configuration](configuration.md). Le runbook détaillé (room bloquée, base verrouillée, mémoire…) est dans [DEPLOYMENT.md](../DEPLOYMENT.md).

## Ce qu’il faut

- Un serveur (ou une VM) avec **Docker** ; **une seule instance** (les rooms et le rate limiting sont en mémoire : pas d’auto-scaling horizontal).
- Un **nom de domaine** pointant vers le serveur, ports **80** et **443** ouverts si vous utilisez le profil Caddy.
- Un **`ADMIN_TOKEN`** : `openssl rand -hex 32` (au moins 32 caractères aléatoires en production).
- Une destination de **sauvegarde** hors serveur pour la base SQLite.
- Pour TikTok : une clé API serveur TikRelay (adaptateur hébergé recommandé, sans cookie TikTok). Le connecteur historique sous AGPL est un opt-in séparé ([LICENSES.md](../LICENSES.md) §3).

## Déploiement Render

Le dépôt contient un Blueprint Render prêt à être synchronisé depuis **`Ishaq74/encycla` → `main`**. Suivre le [guide Render dédié](render.md) pour créer le service, vérifier le disque persistant, conserver les secrets côté serveur et effectuer la recette après déploiement.

**Attention :** Render exige un service Web payant pour attacher un disque persistant. Le Blueprint utilise SQLite sur ce disque et une seule instance ; le plan gratuit ne convient pas à cette configuration.

## Mise en ligne (Docker + Caddy)

```bash
git clone https://github.com/Ishaq74/encycla.git && cd encycla
cp .env.example .env
# Éditer : NODE_ENV=production, PUBLIC_ORIGIN=https://<domaine>,
# ADMIN_TOKEN, DOMAIN, TRUST_PROXY=true
docker compose --profile proxy up -d --build
curl -s https://<domaine>/api/health   # {"status":"ok",...}
docker compose logs -f encycla
```

Caddy obtient le certificat TLS automatiquement ([deploy/Caddyfile](../../deploy/Caddyfile)). Le conteneur applicatif est non-root, en système de fichiers en lecture seule, sans capacités, avec un healthcheck sur `GET /readyz`.

## Docker seul (sans Caddy)

```bash
docker build -t encycla .                              # sans le connecteur TikTok
docker build --build-arg WITH_TIKTOK=true -t encycla . # avec
docker compose up -d --build                           # application sur 127.0.0.1:3000
```

Ou un `docker run` :

```bash
docker run -d --env-file .env -p 127.0.0.1:3000:3000 \
  -v encycla-db:/app/data/db -e DATABASE_PATH=/app/data/db/encycla.db encycla
```

Volumes Compose : base SQLite (`encycla-data`, à sauvegarder) et cache d’images (`encycla-image-cache`, jetable, plafonné par `IMAGE_CACHE_MAX_MB`).

## Sans Docker (Node 22)

```bash
pnpm install --frozen-lockfile && pnpm run build
NODE_ENV=production PUBLIC_ORIGIN=https://<domaine> ADMIN_TOKEN=<64 hex> TRUST_PROXY=true \
  node dist/server/index.js
```

Derrière Caddy ou Nginx, relayer le WebSocket pour `/socket.io`. Exemples : [DEPLOYMENT.md §6.3](../DEPLOYMENT.md).

## Plateforme (PaaS)

Toute plateforme qui exécute un `Dockerfile` convient si elle offre : une seule instance, un **volume persistant** pour `DATABASE_PATH`, les **WebSockets**, et les variables de [configuration](configuration.md) (`PUBLIC_ORIGIN` = l’URL https publique, `TRUST_PROXY=true` derrière le routeur). Healthcheck recommandé : `GET /readyz` (ou `GET /api/health`).

## Santé, métriques et journaux

| Tâche | Comment |
| --- | --- |
| Vivacité | `GET /healthz` — le processus répond (toujours 200). |
| Prêt à servir | `GET /readyz` — questions chargées, `SELECT 1` sur la base, arrêt non commencé ; `503` sinon. C’est le healthcheck Docker. |
| Santé applicative | `GET /api/health` : `ok`, `degraded` (base indisponible, TikTok déconnecté…) ou `error` (`503`). |
| Métriques | `curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<domaine>/metrics` (Prometheus : requêtes, latence, rooms, sockets, file, TikTok, mémoire). |
| Logs | JSON sur la sortie standard, sans IP persistée, sans cookie ni jeton. Niveau : `LOG_LEVEL` (`debug`, `info`, `warn`, `error`). Identifiant `X-Request-Id`. |

## Sauvegardes et restauration

Les sauvegardes SQLite à chaud sont automatiques toutes les `BACKUP_INTERVAL_HOURS` (défaut 6 h) dans `BACKUP_DIR` (défaut : `backups/` à côté de la base). `BACKUP_KEEP` (défaut 28) fichiers sont gardés par rotation. `BACKUP_INTERVAL_HOURS=0` ou `BACKUP_DIR` défini mais vide désactive le mécanisme (D-119).

Ponctuellement, depuis une installation Node :

```bash
pnpm db:backup
```

Restauration, **serveur arrêté** :

```bash
pnpm db:restore latest --yes
```

La commande vérifie la sauvegarde, garde l’ancienne base de côté, et supprime les fichiers `-wal` / `-shm`. Copiez ensuite le dossier de sauvegardes **hors du serveur**.

## Mises à jour et redémarrage

```bash
git pull && docker compose --profile proxy up -d --build
```

Les migrations et la synchronisation des questions s’appliquent au démarrage. Après un redémarrage, le classement est conservé. Les rooms web en cours de moins de 10 minutes peuvent être restaurées (D-117, délai de grâce de 5 s) ; les rooms TikTok, terminées ou trop anciennes ne le sont pas (les joueurs voient l’avis de redémarrage). Les autres rooms en cours sont perdues (matchs marqués `abandoned`).

## Activer TikTok

Pour l'adaptateur hébergé recommandé, ajouter les secrets côté serveur (pas dans le navigateur) :

```dotenv
TIKTOK_ENABLED=true
TIKTOK_ADAPTER=tikrelay
TIKRELAY_API_KEY=<clé serveur>
```

Aucun cookie ou mot de passe TikTok n'est requis. Les clés de test TikRelay produisent seulement des événements d'exemple qu'Encycla rejette ; une clé active est nécessaire pour un vrai live. L'adaptateur historique `TIKTOK_ADAPTER=live` nécessite un cookie et une image construite avec `WITH_TIKTOK=true` ; il reste optionnel et sous AGPL-3.0-only. Voir [TIKTOK.md](../TIKTOK.md) et [LICENSES.md](../LICENSES.md).

## Fermer une room bloquée

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  https://<domaine>/api/admin/rooms/CODE/close
```

Limites assumées en v1 : une seule instance, rooms principalement en mémoire, rate limiting en mémoire, connecteur TikTok non officiel.
