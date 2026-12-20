# Déployer Encycla sur Render

[Retour au guide d’auto-hébergement](hebergement.md) · [Configuration](configuration.md) · [Runbook technique](../DEPLOYMENT.md)

Ce guide décrit le déploiement du dépôt canonique **Ishaq74/encycla**, exclusivement depuis la branche **`main`**, avec le Blueprint versionné dans [`render.yaml`](../../render.yaml).

## Architecture prévue

Le conteneur démarre via `scripts/docker-entrypoint.sh` : Render monte le disque après la création de l'image, ce qui masque les permissions préparées dans le Dockerfile. Le point d'entrée crée donc les répertoires persistants, leur attribue l'utilisateur applicatif `encycla`, puis abandonne les privilèges root avant de lancer Node.js. Ne pas supprimer ce mécanisme sans le remplacer par une stratégie équivalente.

- Service Web Render en **Docker**, région **Frankfurt**.
- Une seule instance : les salons et le rate limiting sont en mémoire.
- Plan de calcul déclaré : `0.5c-512mb` (0,5 CPU / 512 Mo RAM).
- Disque persistant de **3 Go**, monté sur `/app/data`.
- SQLite : `/app/data/db/encycla.db`.
- Cache Commons : `/app/data/image-cache`.
- Sauvegardes SQLite automatiques dans le dossier `backups` à côté de la base.
- TikTok désactivé au premier démarrage.
- Déploiement automatique uniquement après réussite des contrôles CI GitHub.

**Important :** Render ne prend en charge les disques persistants que sur les services Web payants. Le plan gratuit n'est donc pas adapté à ce Blueprint. Un disque persistant impose également un arrêt de l'ancienne instance avant le remplacement lors d'un déploiement ; prévoir une courte indisponibilité à chaque mise à jour. Ne pas activer plusieurs instances : Render interdit le scaling horizontal avec un disque persistant et l'architecture v1 n'est pas multi-instance.

## 1. Créer le service

1. Connecter le compte GitHub à Render et autoriser l'accès au dépôt **`Ishaq74/encycla`**.
2. Dans le tableau de bord Render, choisir **New → Blueprint**.
3. Sélectionner le dépôt `Ishaq74/encycla`.
4. Vérifier que la branche et le Blueprint sélectionnés sont ceux de **`main`** et de la racine (`render.yaml`).
5. Examiner les ressources et leur coût affichés par Render avant de confirmer la création.
6. Laisser Render créer le service `encycla`, son disque et les variables décrites par le Blueprint.

Ne pas créer un deuxième service à la main en parallèle : le Blueprint doit rester la source de vérité de la configuration.

## 2. Secrets et variables

Le Blueprint génère automatiquement `ADMIN_TOKEN` avec Render. Le secret ne doit jamais être copié dans Git, dans une capture d'écran, dans le navigateur ou dans un message public.

Au premier déploiement, conserver :

| Variable | Valeur initiale |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_PATH` | `/app/data/db/encycla.db` |
| `IMAGE_CACHE_DIR` | `/app/data/image-cache` |
| `TRUST_PROXY` | `true` |
| `TIKTOK_ENABLED` | `false` |
| `TIKTOK_ADAPTER` | `tikrelay` |
| `ADMIN_TOKEN` | Généré par Render |

Render fournit `PORT` et `RENDER_EXTERNAL_URL`. L'application utilise `RENDER_EXTERNAL_URL` comme origine publique de repli ; il n'est pas nécessaire de recopier manuellement une URL provisoire dans Git.

**Ne pas activer TikTok avant la recette du jeu web.** Pour activer ensuite TikTok LIVE, ajouter `TIKRELAY_API_KEY` comme variable secrète dans les paramètres du service, puis régler `TIKTOK_ENABLED=true`. Utiliser une clé TikRelay active autorisant les vrais lives : les clés de test ne produisent que des événements d'exemple, rejetés par Encycla. TikRelay est un fournisseur tiers indépendant de TikTok.

## 3. Contrôles après le premier déploiement

Attendre que le déploiement soit marqué **Live**, puis vérifier :

1. `https://<service>.onrender.com/readyz` répond en HTTP 200.
2. `https://<service>.onrender.com/api/health` renvoie `status: "ok"`, `db: "ok"` et `questions: "ok"`.
3. La page d'accueil charge les images et les trois langues.
4. Un parcours complet solo fonctionne.
5. Deux navigateurs peuvent rejoindre un salon privé et échanger en temps réel (Socket.IO / WebSocket).
6. Après un redémarrage manuel, le classement et la base restent présents.

Si `/readyz` échoue, consulter les journaux du service avant de modifier les variables. Si `/api/health` indique `degraded` ou `db: "disabled"`, **ne pas annoncer la production comme opérationnelle** : vérifier le montage du disque, les droits d'écriture et `DATABASE_PATH`.

## 4. Sauvegardes et limites du disque

Les sauvegardes automatiques sont conservées sur le même disque persistant que SQLite. Elles protègent notamment contre une corruption logique ou une erreur de migration, mais **ne constituent pas une sauvegarde indépendante du compte ou du disque Render**.

Après mise en service :

- vérifier dans les logs l'événement `db.backups_scheduled`, puis `db.backup_written` ;
- planifier une copie régulière des sauvegardes hors de Render ;
- effectuer une restauration test sur un environnement séparé avant d'en avoir besoin ;
- surveiller l'espace du disque de 3 Go, en particulier la croissance de `db/backups` et du cache images.

Le disque persistant est attaché à une seule instance et n'est pas accessible pendant les phases de build ou de pré-déploiement. Les migrations SQLite sont donc appliquées au démarrage du conteneur par l'application ; ne pas déplacer les migrations dans une commande de pré-déploiement Render qui tenterait d'accéder au disque.

## 5. Recette TikTok réelle

La CI utilise un adaptateur simulé ; elle ne prouve pas qu'un vrai live TikTok fonctionne. Avant d'annoncer cette fonctionnalité :

1. ajouter une clé TikRelay active comme secret Render ;
2. activer `TIKTOK_ENABLED=true` ;
3. créer un salon de test pour un live réellement actif ;
4. vérifier la connexion du chat et les votes A/B/C/D depuis un compte spectateur distinct ;
5. vérifier les reconnexions, la fermeture du salon et les journaux expurgés ;
6. refaire la recette sur un vrai iPhone en partage d'écran.

Ne jamais exposer `ADMIN_TOKEN` ou `TIKRELAY_API_KEY` dans une URL publique, un overlay, le client web ou les logs.

## 6. Déploiements suivants

Le service suit **`main` uniquement** et utilise `autoDeployTrigger: checksPass`. Une fusion sur `main` déclenche le déploiement seulement si les contrôles GitHub requis sont détectés et réussissent.

Après chaque déploiement, refaire les contrôles `/readyz`, `/api/health`, solo, salon temps réel et persistance. Avec le disque persistant, anticiper une courte coupure pendant le remplacement de l'instance.

## Références officielles

- [Render Blueprints](https://render.com/docs/blueprint-spec)
- [Disques persistants Render](https://render.com/docs/disks)
- [Contrôles de santé Render](https://render.com/docs/health-checks)
- [Variables d'environnement Render](https://render.com/docs/configure-environment-variables)
- [Déploiements et contrôles CI Render](https://render.com/docs/deploys)
