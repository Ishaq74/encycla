# Déployer Encycla manuellement sur Render

[Retour au guide d’auto-hébergement](hebergement.md) · [Configuration](configuration.md) · [Runbook technique](../DEPLOYMENT.md)

Ce guide décrit la création **manuelle depuis le tableau de bord Render**, pour le dépôt canonique **Ishaq74/encycla**, exclusivement depuis la branche **`main`**.

**Important :** choisir **New → Web Service**, et non **New → Blueprint**. Le dépôt contient toujours `render.yaml` à titre de référence, mais il n'est pas nécessaire de l'importer pour cette procédure.

## Architecture à configurer

- Service Web Render en **Docker**, région **Frankfurt**.
- Une seule instance : les salons et le rate limiting sont en mémoire.
- Plan de calcul de référence : **0,5 CPU / 512 Mo RAM** (choisir l'équivalent proposé dans le tableau de bord).
- Disque persistant de **3 Go**, monté sur `/app/data`.
- SQLite : `/app/data/db/encycla.db`.
- Cache Commons : `/app/data/image-cache`.
- Sauvegardes SQLite automatiques dans le dossier `backups` à côté de la base.
- TikTok désactivé au premier démarrage.
- Vérification de santé : `/readyz`.
- Déploiement automatique après réussite des contrôles CI GitHub, si cette option est proposée.

**Limites importantes :** Render ne prend en charge les disques persistants que sur les services Web payants. La création manuelle ne contourne pas cette exigence : Render peut demander un moyen de paiement pour les ressources payantes. Un disque persistant impose également une courte interruption pendant le remplacement de l'instance. Ne pas activer plusieurs instances.

## 1. Créer le Web Service manuellement

1. Connecter le compte GitHub à Render et autoriser l'accès au dépôt **`Ishaq74/encycla`**.
2. Dans Render, choisir **New → Web Service** (pas Blueprint).
3. Sélectionner le dépôt **`Ishaq74/encycla`**.
4. Renseigner les paramètres suivants :

| Paramètre Render | Valeur |
| --- | --- |
| Name | `encycla` |
| Branch | `main` |
| Runtime | `Docker` |
| Region | Frankfurt |
| Dockerfile Path | `./Dockerfile` |
| Docker Context | `.` |
| Instance count | 1 |
| Health Check Path | `/readyz` |
| Auto-Deploy | Après réussite des contrôles CI, si disponible |

5. Choisir le plan de calcul correspondant à **0,5 CPU / 512 Mo RAM** (ou le plus proche disponible). Vérifier le prix affiché avant de continuer.
6. Dans la section **Disks**, ajouter un disque :

| Paramètre | Valeur |
| --- | --- |
| Name | `encycla-data` |
| Mount Path | `/app/data` |
| Size | `3 GB` |

7. Ajouter les variables de la section suivante.
8. Vérifier une dernière fois le dépôt, la branche, le plan et le coût, puis créer le Web Service.

Ne pas créer ensuite un Blueprint pour ce même service : il ne faut qu'un seul service de production.

## 2. Variables d'environnement

Ajouter ces variables dans **Environment** :

| Variable | Valeur |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_PATH` | `/app/data/db/encycla.db` |
| `IMAGE_CACHE_DIR` | `/app/data/image-cache` |
| `IMAGE_CACHE_MAX_MB` | `512` |
| `TRUST_PROXY` | `true` |
| `TIKTOK_ENABLED` | `false` |
| `TIKTOK_ADAPTER` | `tikrelay` |
| `ADMIN_TOKEN` | Générer une valeur secrète forte dans Render |

Render fournit `PORT` et `RENDER_EXTERNAL_URL`. Ne pas recopier une URL provisoire dans Git.

**Secrets :** `ADMIN_TOKEN` doit rester côté serveur. Ne jamais le committer, l'exposer dans le navigateur, le mettre dans une URL publique ou l'inclure dans les logs.

**Ne pas activer TikTok au premier déploiement.** Pour activer ensuite TikTok LIVE, ajouter `TIKRELAY_API_KEY` comme variable secrète dans Render, puis régler `TIKTOK_ENABLED=true`. Utiliser une clé TikRelay active autorisant les vrais lives. TikRelay est un fournisseur tiers indépendant de TikTok.

## 3. Premier déploiement et contrôles

Attendre que Render marque le service **Live**, puis vérifier :

1. `https://<service>.onrender.com/readyz` répond en HTTP 200.
2. `https://<service>.onrender.com/api/health` renvoie `status: "ok"`, `db: "ok"` et `questions: "ok"`.
3. La page d'accueil charge les images et les trois langues.
4. Un parcours complet solo fonctionne.
5. Deux navigateurs peuvent rejoindre un salon privé et échanger en temps réel (Socket.IO / WebSocket).
6. Après un redémarrage manuel, le classement et la base restent présents.

Si `/readyz` échoue, consulter les journaux du service avant de modifier les variables. Si `/api/health` indique `degraded` ou `db: "disabled"`, **ne pas annoncer la production comme opérationnelle** : vérifier le montage du disque, les droits d'écriture et `DATABASE_PATH`.

## 4. Disque et sauvegardes

Le point d'entrée Docker prépare les répertoires du disque monté, attribue les droits à l'utilisateur applicatif non-root `encycla`, puis abandonne les privilèges root. Ne pas supprimer `scripts/docker-entrypoint.sh` ni modifier le chemin de montage sans remplacer ce mécanisme.

Les sauvegardes automatiques stockées sur le même disque que SQLite ne constituent pas une sauvegarde indépendante du compte ou du disque Render. Après mise en service :

- vérifier dans les logs `db.backups_scheduled`, puis `db.backup_written` ;
- planifier une copie régulière chiffrée hors de Render ;
- effectuer une restauration test sur un environnement séparé ;
- surveiller les 3 Go, en particulier `db/backups` et le cache images.

## 5. Recette TikTok réelle

La CI utilise un adaptateur simulé ; elle ne prouve pas qu'un vrai live TikTok fonctionne. Avant d'annoncer cette fonctionnalité :

1. ajouter une clé TikRelay active comme secret Render ;
2. activer `TIKTOK_ENABLED=true` ;
3. créer un salon de test pour un live réellement actif ;
4. vérifier la connexion du chat et les votes A/B/C/D depuis un compte spectateur distinct ;
5. vérifier les reconnexions, la fermeture du salon et les journaux expurgés ;
6. refaire la recette sur un vrai iPhone.

Ne jamais exposer `ADMIN_TOKEN` ou `TIKRELAY_API_KEY` dans le client web ou les logs.

## 6. Déploiements suivants

Le service doit suivre **`main` uniquement**. Après chaque déploiement, refaire les contrôles `/readyz`, `/api/health`, solo, salon temps réel et persistance. Avec le disque persistant, anticiper une courte coupure pendant le remplacement de l'instance.

## Références officielles

- [Render Web Services](https://render.com/docs/web-services)
- [Disques persistants Render](https://render.com/docs/disks)
- [Contrôles de santé Render](https://render.com/docs/health-checks)
- [Variables d'environnement Render](https://render.com/docs/configure-environment-variables)
- [Déploiements Render](https://render.com/docs/deploys)
