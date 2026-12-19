# Dépannage et FAQ

[English](../en/troubleshooting.md) · [Index](../README.md)

Problèmes fréquents, côté joueur, hébergeur et streamer. Le runbook d’exploitation (base verrouillée, mémoire, room bloquée) est dans [DEPLOYMENT.md](../DEPLOYMENT.md).

## Le serveur refuse de démarrer (« Invalid configuration »)

Lire la liste affichée (aucun secret n’y figure). En production il faut :

- un `ADMIN_TOKEN` d’au moins 32 caractères aléatoires (`openssl rand -hex 32`) ;
- un `PUBLIC_ORIGIN` exact en `https://…`, sans slash final ni chemin ;
- pas de `RATE_LIMIT=off` ;
- avec TikTok réel (`TIKTOK_ENABLED=true` et `TIKTOK_ADAPTER=live`) : `TIKTOK_SESSION_COOKIE`.

Voir [Configuration](configuration.md).

## « Déconnecté » en haut à droite, rien ne se passe

Le WebSocket ne passe pas. Vérifier que le proxy relaie `/socket.io` (upgrade HTTP), que `PUBLIC_ORIGIN` est **exactement** l’URL du site, et que `TRUST_PROXY=true` (ou le bon nombre de sauts) derrière un reverse proxy.

## Les images ne s’affichent pas

Le serveur doit joindre `upload.wikimedia.org` en sortie HTTPS. Le cache `IMAGE_CACHE_DIR` (défaut `data/image-cache`, plafond `IMAGE_CACHE_MAX_MB`) évite de retélécharger. Les images du jeu passent par `/img/<jeton>` : un jeton périmé (après la manche) ne sert plus.

## Trop de requêtes (429)

Les plafonds (par minute, sauf mention) sont dans `server/security/limits.ts` (D-118, [Sécurité](securite.md)) :

- API anonyme : 120/IP ; API avec session : 120/session, plafond 1 200/IP ;
- création de session : 30/IP ; admin : 30/IP ; images : 1 200/IP ;
- jointure de salon : 10/joueur et 60/IP ; connexions Socket.io : 120/IP ;
- autres événements socket : 10/s par connexion, rafale 20.

Un joueur connecté est compté sur sa session, donc une classe derrière une même IP peut jouer. Derrière un proxy, **sans** `TRUST_PROXY`, tous les joueurs partagent l’IP du proxy pour les budgets par IP.

Les fichiers statiques et `GET /api/health` (ainsi que `/healthz` et `/readyz`) ne sont pas limités.

## La catégorie est « Bientôt disponible »

Moins de 100 questions dans la langue choisie. Ajouter des titres et régénérer : [Pipeline éditorial](contenu.md). Les 23 catégories actuelles passent le seuil en français, anglais et arabe.

## TikTok : `CHAT HORS LIGNE`

Vérifier que le live est en cours, le `@` saisi, le cookie du compte dédié, et que l’image Docker a été construite avec `WITH_TIKTOK=true` si vous utilisez le connecteur réel. Le connecteur réessaie seul (1 s → 30 s ; plus lent si le live semble hors ligne, D-121). La room se met en pause au prochain moment sûr ; on la reprend à la main depuis la console ou la page téléphone.

## TikTok : « Un salon TikTok est déjà ouvert »

Une seule room TikTok à la fois. La fermer depuis la console streamer, la console de jeu, la page téléphone, ou :

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  https://<domaine>/api/admin/rooms/CODE/close
```

## Un joueur a rechargé la page

Il retrouve sa partie (reconnexion par session). Après la fin, « Retour à l’accueil » le sort du salon terminé. Après un redémarrage du serveur, les rooms web de moins de 10 minutes peuvent être restaurées (D-117) ; les rooms TikTok ne le sont pas.

## Comment tester TikTok sans compte ?

```bash
TIKTOK_ENABLED=true TIKTOK_ADAPTER=fake ADMIN_TOKEN=dev-admin-token16 pnpm run dev
```

Puis ouvrir `/?mode=admin` ou `/?mode=mobile-live`. La console affiche « Chat simulé (démo) » et un simulateur A/B/C/D.

## La voix ne s’entend pas dans OBS

La source Navigateur d’OBS (CEF) n’expose souvent aucune voix. Ouvrir la console de jeu dans Chrome ou Edge et capturer l’audio de cette application dans OBS. Détail : [Live TikTok depuis un PC](tiktok-obs.md).

## Le live téléphone s’éteint ou le partage d’écran est noir

La page `/?mode=mobile-live` doit rester **au premier plan**. Le verrouillage d’écran (`wakeLock`) ne tient que tant que l’onglet est visible. Voir [Live TikTok depuis un téléphone](tiktok-telephone.md).

## `pnpm audit` signale une vulnérabilité

La CI exécute `pnpm audit --prod`. Les correctifs passent par une mise à jour ou un `pnpm.overrides` documenté dans [SECURITY.md](../SECURITY.md), pas par un ignore silencieux.
