# TikTok LIVE integration — état et décision

- État vérifié : 19 décembre 2026
- Référence produit : [SPECIFICATION.md](SPECIFICATION.md)
- Protocole cible : [PROTOCOL.md](PROTOCOL.md)
- Décisions : [ADR-019](ADR.md#adr-019--source-du-chat-tiktok-et-frontière-dadaptation) et [ADR-020](ADR.md#adr-020--fournisseur-de-chat-tiktok-live)

## Objectif produit

L'animateur doit pouvoir lancer Encycla sur TikTok LIVE depuis un seul iPhone, sans ordinateur ni OBS. Les spectateurs répondent par un commentaire strictement égal à `A`, `B`, `C` ou `D`. Le serveur reste l'unique autorité pour les phases, les réponses, les vies et les scores.

Le partage de l'écran iOS et la lecture du chat TikTok sont deux problèmes distincts :

1. Le partage d'écran affiche le Stage Encycla sur le LIVE, si le compte TikTok possède la fonction adaptée.
2. Le connecteur serveur lit les commentaires LIVE afin de les convertir en événements de jeu.

Le succès du premier ne prouve pas le second.

## Vérification des sources officielles TikTok

La documentation officielle TikTok Webhooks consultée le 19 décembre 2026 décrit un callback HTTPS et des événements tels que `authorization.removed`, `video.upload.failed`, `video.publish.completed` et `portability.download.ready`. La liste publiée ne contient pas de flux générique de commentaires TikTok LIVE.

- Webhooks overview : https://developers.tiktok.com/docs/en/webhooks-overview
- Webhooks events : https://developers.tiktok.com/docs/en/webhooks-events
- Developer Guidelines : https://developers.tiktok.com/docs/en/our-guidelines-developer-guidelines

Cela décrit uniquement les API publiques et documents vérifiés ; cela n'exclut pas un accès restreint/partenaire sur demande auprès de TikTok.

## Fournisseur étudié : TikRelay

TikRelay est un service indépendant, non affilié à TikTok. Il maintient la connexion à TikTok LIVE et fournit les événements normalisés au client par WebSocket. Il annonce une offre gratuite de 2 500 requêtes par jour et jusqu'à 25 rooms LIVE simultanées ; les sockets sont comptés par room ouverte, pas par événement. Les plans payants publiés commencent à 29 USD/mois. Ces limites et tarifs sont ceux affichés au moment de la vérification et doivent être revérifiés avant mise en production.

- Site / tarifs : https://tikrelay.com/
- Documentation API : https://docs.tikrelay.com/
- WebSockets : https://docs.tikrelay.com/websockets.md
- Créer une connexion LIVE : https://docs.tikrelay.com/reference/live_connect.md

### Flux utilisé

1. Le serveur Encycla envoie `POST https://api.tikrelay.com/v1/live/connect` avec `mode: "hosted"`, le `@username` et `Authorization: Bearer TIKRELAY_API_KEY`.
2. TikRelay renvoie un URL WebSocket hébergé et un jeton de socket limité à ce créateur.
3. Le serveur ouvre le WebSocket `wss://ws.tikrelay.com/v1/rooms/{username}?token=...`.
4. Les événements `chat` sont normalisés vers `TikTokChatMessage`.
5. L'adaptateur utilise un backoff exponentiel (1 à 30 secondes) après fermeture du WebSocket.
6. La clé API TikRelay ne quitte jamais le serveur ; le jeton du WebSocket hébergé n'est jamais envoyé au navigateur par Encycla.

Le flux de données est en lecture seule : Encycla n'envoie aucun message dans le chat et ne nécessite aucun cookie TikTok, mot de passe ou `sessionid`.

### Clé de test

Les clés de test TikRelay peuvent diffuser un flux d'exemple enregistré où les spectateurs sont anonymisés. Le premier frame marque ces données avec `sample: true`. L'adaptateur livré expose `sampleData: true` et **ignore complètement les événements chat d'exemple** : ils ne deviennent jamais des joueurs et ne peuvent pas marquer des points.

Pour un vrai LIVE, il faudra une clé de production TikRelay et la configuration serveur `TIKRELAY_API_KEY`.

### Limites et précautions

- TikRelay est un service tiers, pas une API officielle ni un produit TikTok ; le créateur doit accepter ses conditions et sa politique de confidentialité avant d'y transmettre un nom de compte LIVE.
- Le serveur transmet le nom public du compte et reçoit les commentaires publics des viewers ; ne pas envoyer de cookie TikTok ou de donnée de connexion TikTok.
- L'offre gratuite peut évoluer ; afficher clairement les quotas et le statut avant un LIVE.
- Les événements peuvent être manqués pendant une déconnexion ; le score n'est pas rejoué à partir d'un historique. Le statut de connexion doit être visible à l'animateur.
- Un flux d'exemple/anonymisé ne doit jamais être utilisé pour une partie réelle.

## Candidat communautaire étudié mais non retenu comme dépendance

Le paquet npm `tiktok-live-connector` (version 2.6.0 consultée) est non officiel, fondé sur la rétro-ingénierie et publié sous AGPL-3.0-only. Le dépôt Encycla ne déclare pas de licence de projet ; le paquet n'est donc pas ajouté comme dépendance.

- npm : https://www.npmjs.com/package/tiktok-live-connector
- GitHub : https://github.com/zerodytrash/TikTok-Live-Connector

## Frontière d'adaptation et code livré

- `server/tiktok/types.ts` : interface fournisseur-neutre `TikTokChatAdapter`, message normalisé et statut de connexion.
- `server/tiktok/parse-answer.ts` : normalisation NFKC et acceptation stricte d'un seul caractère A/B/C/D.
- `server/tiktok/vote-gate.ts` : déduplication d'événement et une réponse par viewer et par question.
- `server/tiktok/fake-adapter.ts` : faux adaptateur local sans réseau.
- `server/tiktok/tikrelay-adapter.ts` : connexion serveur au WebSocket hébergé TikRelay, normalisation des événements `chat`, backoff de reconnexion et rejet des données d'exemple.
- `tests/tiktok/*` : tests déterministes ; aucune connexion externe requise par la CI.

## Sécurité

- `TIKRELAY_API_KEY` doit être défini uniquement dans l'environnement du serveur (hébergeur / secret de déploiement), jamais dans `VITE_*`, le bundle ou le navigateur.
- Le socket URL hébergé est validé pour le domaine exact `ws.tikrelay.com`.
- Aucun cookie `sessionid`, mot de passe, jeton TikTok ou cookie de navigateur n'est demandé au créateur.
- Le texte brut du chat ne doit pas être logué.
- Le parseur n'accepte pas `A!`, `réponse A`, `@A`, `A 😊` ou plusieurs lettres.
- Les identifiants TikTok persistés doivent être limités à l'identité viewer et à la finalité du jeu prévue par la politique de données du projet.

## Non livré / étapes suivantes

- Le runtime en mémoire crée les rooms et transmet les réponses A/B/C/D au moteur ; l'API REST de création, de lecture et de contrôle est livrée.
- Le Stage portrait et le panneau de contrôle repliable sont livrés ; le polling est HTTP (1 seconde), sans Socket.IO pour l'instant.
- La clé de production TikRelay n'a pas été fournie ni configurée dans un hébergement.
- Aucun test de connexion à un vrai LIVE et aucun test iPhone réel n'ont été exécutés.
- Le service Express actuel ne sert pas encore le build client en production ; l'hébergement/fallback SPA reste à terminer.

Avant de déclarer Encycla prêt pour un LIVE :
1. définir `TIKRELAY_API_KEY` et `ENCYCLA_OPERATOR_TOKEN` dans l'environnement du serveur hébergé ;
2. héberger le client avec fallback SPA et HTTPS ;
3. valider la connexion en lecture seule sur un LIVE de test autorisé ;
4. tester reconnexions, événements dupliqués, latence et quotas ;
5. valider le partage d'écran et le panneau de contrôle sur un iPhone réel ;
6. décider si le polling HTTP actuel suffit ou s'il faut ajouter Socket.IO.
