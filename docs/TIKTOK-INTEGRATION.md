# TikTok LIVE integration — état et décision

- État vérifié : 2026-12-19
- Référence produit : [SPECIFICATION.md](SPECIFICATION.md)
- Protocole cible : [PROTOCOL.md](PROTOCOL.md)
- Décision : [ADR-019](ADR.md#adr-019--source-du-chat-tiktok-et-frontière-dadaptation)

## Objectif produit

L'animateur doit pouvoir lancer Encycla sur TikTok LIVE depuis un seul iPhone, sans ordinateur ni OBS. Les spectateurs répondent par un commentaire strictement égal à `A`, `B`, `C` ou `D`. Le serveur reste l'unique autorité pour les phases, les réponses, les vies et les scores.

Le partage de l'écran iOS et la lecture du chat TikTok sont deux problèmes distincts :

1. Le partage d'écran affiche le Stage Encycla sur le LIVE, si le compte TikTok possède la fonction adaptée.
2. Le connecteur serveur lit les commentaires LIVE afin de les convertir en événements de jeu.

Le succès du premier ne prouve pas le second.

## Vérification des sources TikTok

La documentation officielle TikTok Webhooks consultée le 19 décembre 2026 décrit un callback HTTPS et des événements tels que `authorization.removed`, `video.upload.failed`, `video.publish.completed` et `portability.download.ready`. La liste publiée ne contient pas de flux de commentaires TikTok LIVE générique.

- Webhooks overview : https://developers.tiktok.com/docs/en/webhooks-overview
- Webhooks events : https://developers.tiktok.com/docs/en/webhooks-events

Par conséquent, Encycla ne doit pas présenter les webhooks officiels comme une source de chat LIVE : ils ne remplissent pas le besoin décrit ici.

## Candidat communautaire étudié

Le paquet `tiktok-live-connector` a été vérifié sur npm le 19 décembre 2026 :

- version publiée : `2.6.0` ;
- licence déclarée : `AGPL-3.0-only` ;
- publication affichée comme datant d'environ huit jours ;
- reçoit notamment les commentaires via le service interne Webcast de TikTok ;
- le README npm indique que la lecture d'un LIVE public peut être réalisée avec le seul `@uniqueId`, sans cookie ni authentification ;
- le projet GitHub précise qu'il s'agit d'une implémentation non officielle, fondée sur la rétro-ingénierie, et qu'elle ne constitue pas une API de production garantie.

Sources :
- npm : https://www.npmjs.com/package/tiktok-live-connector
- GitHub : https://github.com/zerodytrash/TikTok-Live-Connector

### Décision pour cette étape

Le dépôt Encycla ne déclare actuellement aucune licence de projet (`license: null`). La dépendance AGPL-3.0-only n'est donc pas ajoutée automatiquement. Le propriétaire du projet doit d'abord confirmer la licence du dépôt et accepter les obligations éventuelles liées à l'intégration ou à la distribution de cette dépendance. Cela ne constitue pas un avis juridique.

Aucun cookie `sessionid`, mot de passe, jeton TikTok ou cookie de navigateur ne doit être demandé au créateur pour lire les commentaires d'un LIVE public. Le MVP reste strictement en lecture seule.

## Frontière d'adaptation livrée

Le code ajoute une interface fournisseur-neutre dans `server/tiktok/types.ts` :

- `TikTokChatAdapter` : connexion, déconnexion, statut, événements de chat ;
- `TikTokChatMessage` : identifiant d'événement, identité viewer, commentaire et date de réception ;
- `parseTikTokAnswer` : normalisation NFKC et acceptation stricte d'un seul caractère A/B/C/D ;
- `TikTokVoteGate` : déduplication d'événement et une réponse par viewer et par question ;
- `FakeTikTokChatAdapter` : adaptateur local sans réseau pour tests déterministes.

La frontière est indépendante de la bibliothèque communautaire étudiée. Le runtime de rooms doit appeler `beginQuestion(questionId)` à chaque nouvelle question, parser le commentaire, vérifier la décision de déduplication, puis transmettre l'événement accepté au moteur autoritaire.

## Non livré / étapes suivantes

- Aucun adaptateur réel TikTok n'est encore connecté au serveur.
- Aucun cookie ou secret TikTok n'est pris en charge.
- Aucun test iPhone réel n'a été exécuté.
- Aucun écran Stage ou Control n'est encore câblé au runtime de room.

Avant de sélectionner un fournisseur réel :
1. valider la licence du dépôt Encycla ;
2. obtenir la décision du mainteneur sur l'utilisation de la bibliothèque AGPL ou choisir un autre fournisseur ;
3. tester une connexion en lecture seule sur un LIVE de test autorisé ;
4. mesurer les reconnexions, événements dupliqués, latences et limites ;
5. mettre à jour cet ADR et verrouiller la version retenue.

## Sécurité et comportement

- Le parseur n'accepte pas `A!`, `réponse A`, `@A`, `A 😊` ou plusieurs lettres.
- Les événements dont l'identifiant ou l'identité est vide sont rejetés par le garde de vote.
- L'adaptateur doit émettre des identifiants d'événements stables afin que la déduplication soit fiable.
- Le texte brut du chat ne doit pas être logué.
- Les identifiants TikTok persistés doivent être limités à l'identité viewer et à la finalité du jeu prévue par la politique de données du projet.
