# Encycla — Sécurité, vie privée et menace

- Version : 1.0
- Date : 2026-10-22
- Statut : exigences de sécurité
- Décisions : [ADR.md](ADR.md)
- Protocole : [PROTOCOL.md](PROTOCOL.md)
- Données : [DATA-MODEL.md](DATA-MODEL.md)

## 1. Modèle de menace

### 1.1 Actifs protégés

1. La bonne réponse et l'article avant `REVEAL`.
2. Les tokens de session, tokens overlay/control et `ADMIN_TOKEN`.
3. L'intégrité des scores et du leaderboard.
4. L'équité des parties (pas de triche, pas de blocage).
5. Les données personnelles minimales des joueurs.
6. La disponibilité du serveur et des rooms TikTok.
7. Les clés TikTok et les secrets d'exploitation.

### 1.2 Frontières de confiance

| Frontière | Confiance |
| --- | --- |
| Navigateur joueur | Non fiable |
| Navigateur overlay/control | Non fiable, token requis |
| Chat TikTok | Non fiable |
| Connecteur TikTok | Non fiable, données à valider |
| Réseau Internet | Non fiable, TLS en production |
| Processus Node | Fiable |
| SQLite local | Fiable, accès filesystem restreint |
| `data/questions.json` | Fiable après validation et revue |

### 1.3 Attaquants considérés

- Joueur curieux qui inspecte le réseau et le bundle.
- Joueur qui modifie les messages Socket.io.
- Joueur qui essaie de répondre pour un autre.
- Host malveillant qui bloque ou skip abusivement.
- Viewer TikTok qui spamme ou usurpe un pseudo.
- Attaquant qui crée massivement des sessions/rooms.
- Attaquant qui exploite une dépendance ou une image distante.
- Opérateur qui expose accidentellement une clé.

### 1.4 Hors périmètre v1

- Attaque physique sur le serveur.
- Compromission de l'infrastructure d'hébergement.
- DDoS volumétrique (à traiter par le reverse proxy/FAI).
- Sécurité du compte TikTok lui-même.
- Multi-tenant ou isolation entre organisations.

## 2. Principes

1. **Server-authoritative** : aucune règle de jeu dans le client.
2. **Least privilege** : chaque token a un rôle et une room.
3. **Defense in depth** : validation, autorisation, rate limit, CSP.
4. **No secret in client** : aucun secret dans le bundle, aucune clé exposée.
5. **Fail closed** : en cas de doute sur un token, une phase ou un payload, refuser.
6. **Minimal data** : ne collecter que le nécessaire.
7. **No HTML from users/content** : tout est rendu comme texte React.
8. **Deterministic security checks** : identiques en test et en production.

## 3. Authentification

### 3.1 Tokens de session

- Format : `sess_` + 32 octets aléatoires (`crypto.randomBytes(32)`) en base64url.
- Stockage serveur : SHA-256 du token brut, jamais le token.
- Durée : 30 jours, expiration fixe (pas de prolongation automatique).
- Transmission : `Authorization: Bearer` ou `handshake.auth.token`.
- Aucun cookie de session.
- Comparaison : lookup par hash, pas de comparaison naïve.
- Un token expiré est supprimé et renvoie `SESSION_EXPIRED`.

Le token est stocké côté client dans `localStorage` sous `encycla.session.v1`. Ce choix est accepté car :

- aucun cookie n'est utilisé, donc pas de CSRF ;
- le XSS est traité par CSP stricte, React et l'absence de HTML injecté ;
- le token est révocable en supprimant la session côté serveur.

### 3.2 Tokens overlay et control

- Générés à la création d'une room TikTok : 32 octets aléatoires.
- Stockés en mémoire sous forme de hash SHA-256.
- Liés à une seule room et à un seul rôle.
- Transmission dans le fragment d'URL (`#token=...`), puis `handshake.auth`.
- Le fragment n'est jamais envoyé au serveur HTTP, donc jamais dans les logs d'accès.
- Aucun token en query string : si un token y est détecté, il est rejeté et redacted des logs.
- Pas d'expiration propre : les tokens restent valides jusqu'à la fermeture de la room.
- Révocation : fermeture de la room ; les tokens ne sont pas régénérés en v1.

### 3.3 `ADMIN_TOKEN`

- 32 octets aléatoires minimum, fourni par variable d'environnement.
- Comparaison à temps constant (`crypto.timingSafeEqual`).
- Jamais exposé au client, jamais loggué.
- Rotation : mise à jour de l'environnement, redémarrage, ancien token invalide.
- Les routes admin renvoient `401 AUTH_REQUIRED` si le token est absent et `401 AUTH_INVALID` s'il est invalide, sans confirmer l'existence de la route.

### 3.4 Sessions TikTok

- Aucune session n'est créée pour un viewer.
- L'identité est `(provider='tiktok', external_id=uniqueId)`.
- Le viewer ne peut pas se reconnecter avec une autre identité.
- Un changement de pseudo TikTok met à jour l'affichage, pas l'identité.

## 4. Autorisation

### 4.1 Matrice des capacités

| Action | Joueur | Host privé | Host public | Control TikTok | Overlay | Admin |
| --- | --- | --- | --- | --- | --- | --- |
| Voir snapshot public | oui (membre) | oui | oui | oui | oui | non |
| Répondre | oui | oui | oui | non | non | non |
| `CONTINUE` | oui | oui | oui | non | non | non |
| `GAME_START` | non | oui (lobby) | non | oui | non | non |
| Pause/resume | non | oui | non | oui | non | non |
| Skip article/level | non | oui | non | oui | non | non |
| Skip question | non | non | non | oui | non | non |
| Réponse manuelle | non | non | non | oui | non | non |
| Fermer la room | non | oui | non | oui | non | oui |
| Créer room TikTok | non | non | non | non | non | oui |
| Approuver question | non | non | non | non | non | oui |

Règles :

- Le host web est le créateur d'une room privée. En room publique, le host est informatif et sans pouvoir.
- En solo, le joueur est host : pause/resume autorisés, skip interdit.
- Le control TikTok est un host opérateur : toutes les capacités de la colonne.
- Un joueur éliminé, ou `FORFEITED` par expiration de reconnexion, perd les capacités de jeu mais garde la lecture. Un départ volontaire en partie le retire de la room.
- Un joueur `FORFEITED` perd tout accès à la room.

### 4.2 Vérifications systématiques

Pour chaque événement :

1. Le socket est-il authentifié avec le bon rôle ?
2. La room existe-t-elle et est-elle ouverte ?
3. Le joueur est-il membre de la room ?
4. La phase autorise-t-elle l'action ?
5. Le joueur a-t-il la capacité ?
6. Le payload est-il valide ?
7. La limite de débit est-elle respectée ?

Toute réponse négative renvoie un code générique et est logguée sans données sensibles.

## 5. Validation des entrées

### 5.1 Schémas Zod

Tous les payloads HTTP et Socket.io sont validés par un schéma Zod strict :

- champs inconnus rejetés (`.strict()`) ;
- types exacts, pas de coercition implicite ;
- chaînes trimées et normalisées ;
- longueurs maximales ;
- enums fermés ;
- UUID validés ;
- entiers bornés.

Un payload invalide renvoie `VALIDATION_ERROR` sans détail interne.

### 5.2 Pseudos

- 2 à 24 graphèmes.
- Lettres Unicode, chiffres, espace, `_`, `-`.
- NFKC, trim, espaces compactés.
- Suppression des caractères de contrôle et des bidi controls.
- Pas de HTML, pas de `@`, pas d'URL.
- Les homoglyphes ne sont pas bloqués en v1 ; l'avatar et le `displayName` calculé par le serveur désambiguïsent.
- Un pseudo vide après normalisation est refusé.

### 5.3 Codes de room

- Exactement 6 caractères.
- Alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- Regex `^[A-HJ-NP-Z2-9]{6}$`.
- Toute autre valeur est rejetée avant le lookup.

### 5.4 Images

Les images passent par le proxy same-origin `/img` (DECISIONS D-107) : le navigateur ne contacte jamais Wikimedia pendant une partie.

- Banque : HTTPS uniquement, fichiers de `upload.wikimedia.org/wikipedia/commons/` (`sourceUrl` sur `commons.wikimedia.org`), `alt` obligatoire et générique (« Photographie d'un animal à identifier »).
- Pas de `data:`, `blob:`, `javascript:`, `file:`.
- Snapshot `QUESTION` : `image = { url: "/img/<jeton>", alt, widths? }` uniquement. Le jeton (128 bits aléatoires, base64url) est propre à la manche, vit 2 h en mémoire et meurt au redémarrage. Crédit, licence, auteur, `sourceUrl` et nom de fichier n'arrivent qu'avec `REVEAL` ; `question.id` est un identifiant de manche opaque et `subject` n'est pas envoyé.
- Anti-SSRF / pas de proxy ouvert : le client ne fournit jamais d'URL, seulement un jeton connu ; le serveur ne récupère que les URL de la banque qui passent une regex stricte (`https://upload.wikimedia.org/wikipedia/commons/[thumb/]x/xy/…`, refusée si le parseur d'URL la réécrirait (segments `.`/`..`), sans `%2f`, `%5c`, `\`, requête ni fragment), `redirect: 'error'`, délai 10 s, 10 Mo au plus.
- Largeurs autorisées : 330, 500, 960 (`?w=`, sinon 400) ; une vignette n'est jamais agrandie.
- Contenu : JPEG ou PNG reconnu par ses octets magiques, sinon 502. EXIF, XMP, IPTC, commentaires JPEG et chunks `tEXt`/`zTXt`/`iTXt`/`eXIf`/`tIME` retirés ; bourrage nul déterministe par jeton et largeur (0-16 Ko après la fin d'image) pour que taille et hash ne correspondent pas au fichier public.
- En-têtes de réponse : `Content-Type` sniffé, `Cache-Control: private, max-age=<durée restante du jeton>`, `ETag` dérivé du jeton (HMAC, `304` sur `If-None-Match`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` ; aucun en-tête amont recopié (pas de `Content-Disposition`, `Last-Modified`, métadonnées Swift). Jeton inconnu ou expiré : `404` `no-store`.
- Rate limiting : 1 200 requêtes/min/IP sur `/img` (§8).
- Risque résiduel assumé : reconnaissance visuelle de l'image (recherche inversée).
- En cas d'image indisponible : placeholder local.

### 5.5 Articles

- Texte brut uniquement.
- Longueur maximale 5 000 caractères.
- Aucune balise HTML acceptée à l'import.
- Rendu React en texte, paragraphes via `split('\n\n')`.
- Interdiction de `dangerouslySetInnerHTML` (règle ESLint bloquante).

### 5.6 Réponses

- `questionId` : identifiant opaque de la manche courante (D-107), jamais le slug de la banque.
- `choiceIndex` : entier strict 0-3.
- `phaseToken` : 32 hex.
- Le temps de réponse n'est jamais fourni par le client.
- Une deuxième réponse est rejetée, même identique.

## 6. Sécurité web

### 6.1 En-têtes

En production, chaque réponse inclut :

```text
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self';
  font-src 'self';
  connect-src 'self' wss://DOMAIN;
  media-src 'self';
  object-src 'none';
  base-uri 'none';
  form-action 'none';
  frame-ancestors 'none';
  upgrade-insecure-requests

Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
```

- En développement, `connect-src` autorise `ws://localhost:3000` et `http://localhost:3000`.
- Aucun `unsafe-inline`, aucun `unsafe-eval`.
- Les styles dynamiques utilisent des variables CSS et des classes, pas `style="..."` arbitraire.
- `frame-ancestors 'none'` protège contre le clickjacking ; l'overlay OBS n'est pas une iframe.

### 6.2 CORS

- Production : même origin uniquement, aucune origine externe.
- Développement : `http://localhost:5173` uniquement.
- Pas de `Access-Control-Allow-Origin: *`.
- Pas de credentials CORS (aucun cookie).
- Les routes admin ne sont pas appelables depuis un navigateur tiers.

### 6.3 CSRF

- Aucun cookie d'authentification.
- Tokens dans `Authorization` ou `handshake.auth`, jamais lus automatiquement par le navigateur.
- Aucune mutation via `GET`.
- `SameSite` non applicable.
- Le risque CSRF est donc nul par construction ; il ne faut pas introduire de cookie de session plus tard sans réévaluer.

### 6.4 XSS

- React échappe les textes.
- Aucun `dangerouslySetInnerHTML`, aucun `innerHTML`, aucun `eval`.
- Les URLs d'images sont validées par allowlist côté serveur ; le client ne reçoit que `/img/<jeton>`.
- Les pseudos et articles sont des textes.
- CSP sans `unsafe-inline`.
- Les erreurs serveur ne sont jamais injectées comme HTML.
- L'overlay applique les mêmes règles.

### 6.5 Clickjacking et ouverture

- `frame-ancestors 'none'`.
- Pas de `window.open` vers des URLs contrôlées par l'utilisateur.
- Les liens externes (crédits image) utilisent `rel="noopener noreferrer"`.

### 6.6 Service worker et cache

- Pas de service worker en v1.
- Les assets sont hashés par Vite.
- `index.html` est `no-cache`.
- Aucune donnée de room dans le cache HTTP.
- Images `/img` : `Cache-Control: private` (jamais `public`, aucun cache partagé ne conserve le lien jeton → image).

## 7. Sécurité Socket.io

- Authentification au handshake, avant tout événement.
- Namespace `/game` uniquement.
- Chaque socket est rattaché à un rôle et, si applicable, à une room.
- Vérification de la room à chaque événement, pas seulement à la connexion.
- Les sockets overlay/control ne peuvent pas envoyer d'événements de jeu.
- Les broadcasts ne sortent jamais de la room.
- `sessionReplaced` : un nouveau socket invalide l'ancien.
- Limite : 10 événements/s, burst 20.
- Taille maximale d'un payload socket : 16 Ko.
- `perMessageDeflate` désactivé (évite les bombes de compression).
- Ping interval 25 s, timeout 20 s.
- Aucun `correctIndex` dans les événements avant `REVEAL`.

## 8. Rate limiting et anti-abus

| Portée | Limite | Stockage |
| --- | --- | --- |
| `/api` avec session valide | 120/min par session | mémoire |
| `/api` sans session (ou jeton forgé) | 120/min par IP | mémoire |
| `/api` plafond, toutes sessions d'une IP | 1 200/min par IP | mémoire |
| `GET /api/health`, `/healthz`, `/readyz` | aucune limite (sondes) | — |
| `GET /metrics` (admin) | 30/min par IP | mémoire |
| Création de session `POST /api/sessions` | 30/min par IP | mémoire |
| Admin et streamer (`/api/admin/*`, `POST /api/tiktok/rooms`) | 30/min par IP | mémoire |
| Images `/img` | 1 200/min par IP | mémoire |
| Fichiers statiques (JS, CSS, polices) | aucune limite | — |
| Rooms par session | 10/min | mémoire |
| File par session | 20/min | mémoire |
| `ROOM_JOIN` | 10/min par joueur et 60/min par IP | mémoire |
| Connexions socket (handshakes) | 120/min par IP | mémoire |
| Événements socket | 10/s, burst 20 | par connexion |
| Réponses | 1/question/joueur | état de room |
| Continues | 1/phase/joueur | état de room |
| Votes small room | 1/proposition/joueur | état de room |
| Rooms simultanées | 200 | mémoire |
| File publique | 500 joueurs | mémoire |
| Viewers TikTok | 100/room | état de room |

- En dépassement : `RATE_LIMITED` (HTTP 429 avec `Retry-After: 60`, ack ou `connect_error` côté socket ; le client retente seul un handshake refusé après 5 à 10 s).
- Toutes les valeurs sont dans `server/security/limits.ts` (D-118).
- **IP partagées** (école, bureau, NAT d'opérateur mobile) : un joueur connecté est compté sur **sa session** (jeton Bearer vérifié en base, pas un cookie : l'app n'en pose aucun), le plafond par IP est dix fois plus haut. Un jeton forgé n'est pas une session et retombe dans le budget anonyme par IP.
- L'IP est celle du client selon `TRUST_PROXY`, aussi pour Socket.io (même règle de sauts qu'Express sur `X-Forwarded-For`). Sans `TRUST_PROXY` derrière un proxy, tout le monde partage l'IP du proxy.
- Les compteurs sont remis à zéro au redémarrage (une instance).

## 9. Gestion des secrets

### 9.1 Variables

| Variable | Portée | Obligatoire |
| --- | --- | --- |
| `PORT` | serveur | non (3000) |
| `NODE_ENV` | serveur | oui |
| `DATABASE_PATH` | serveur | non (`data/encycla.db`) |
| `ADMIN_TOKEN` | serveur | oui en production |
| `TIKTOK_USERNAME` | serveur | facultatif (live par défaut) |
| `TIKRELAY_API_KEY` | serveur uniquement | si TikTok avec `TIKTOK_ADAPTER=tikrelay` |
| `TIKTOK_SESSION_COOKIE` | serveur | uniquement avec l'adaptateur historique `live` |
| `TIKTOK_ENABLED` | serveur | non |
| `PUBLIC_ORIGIN` | serveur | oui en production |
| `LOG_LEVEL` | serveur | non |

### 9.2 Règles

- `.env` est gitignoré.
- `.env.example` ne contient que des placeholders.
- Aucune variable secrète n'est préfixée `VITE_`.
- `vite.config.ts` ne définit aucune clé.
- Les logs redacted : `Authorization`, `token`, `cookie`, `password`, `secret`, `key`.
- Les tokens ne sont jamais dans les URLs HTTP (fragment pour overlay/control).
- Les clés sont chargées au démarrage et validées ; le serveur refuse de démarrer si une clé obligatoire manque lorsque TikTok est activé en production.
- Rotation documentée dans [DEPLOYMENT.md](DEPLOYMENT.md).

### 9.3 TikTok

- `TIKRELAY_API_KEY` est un secret critique, chargé uniquement côté serveur et jamais exposé au navigateur, à l'overlay ou aux logs.
- L'adaptateur hébergé ne demande aucun cookie ou mot de passe TikTok. En cas de fuite de clé, la révoquer dans le tableau de bord TikRelay et la remplacer dans les secrets de l'hébergeur.
- `TIKTOK_SESSION_COOKIE` ne concerne que l'adaptateur historique optionnel `live` : c'est aussi un secret critique, jamais loggué ni exposé ; en cas de fuite, déconnecter la session TikTok et faire tourner le cookie.

## 10. Sécurité du contenu

- Les questions et articles sont revus par un humain.
- Aucun HTML, aucun Markdown non échappé.
- Les images sont créditées et sous licence vérifiée.
- Un contenu signalé peut être retiré de `questions.json` puis réimporté.
- Aucune donnée personnelle dans les questions.

## 11. Journalisation et observabilité

### 11.1 Logs

- JSON structuré.
- Champs : `timestamp`, `level`, `event`, `requestId`, `roomCode`, `playerId`, `errorCode`.
- Redaction automatique des secrets.
- Pas de token, pas de cookie, pas d'IP brute, pas de contenu d'article.
- Les erreurs 5xx incluent une stack côté serveur, jamais côté client.
- Rétention : 30 jours.

### 11.2 Métriques

- Rooms actives, joueurs connectés, matchs terminés.
- Latence HTTP p95/p99.
- Erreurs par code.
- Reconnexions, timeouts, abandons.
- Connexions TikTok, commentaires parsés/rejetés.
- Aucune métrique par joueur identifiable.

### 11.3 Alertes

- Taux d'erreur 5xx > 1 % pendant 5 min.
- Base indisponible.
- Aucune room alors que des sockets sont connectés.
- Connecteur TikTok déconnecté > 5 min.
- Pic de `RATE_LIMITED`.

## 12. Vie privée

### 12.1 Données collectées

| Donnée | Finalité | Base | Rétention |
| --- | --- | --- | --- |
| Pseudo | Affichage, leaderboard | jeu | indéfinie |
| Avatar | Affichage | jeu | indéfinie |
| ID joueur | Identité technique | jeu | indéfinie |
| Scores | Leaderboard | jeu | indéfinie |
| `uniqueId` TikTok | Identité viewer | jeu | indéfinie |
| Pseudo TikTok | Affichage | jeu | indéfinie |

### 12.2 Minimisation

- Pas d'email, pas de téléphone, pas de nom réel.
- Pas de géolocalisation.
- Pas de tracking publicitaire.
- Pas de cookies analytiques.
- Pas de fingerprinting.
- Les IP ne sont jamais persistées : elles servent uniquement au rate limiting en mémoire et sont oubliées.

### 12.3 Droits

- Un joueur peut changer son pseudo.
- Une demande de suppression est traitée manuellement par l'opérateur : suppression de `players`, `scores` associés ou anonymisation.
- Les scores des matchs terminés peuvent être anonymisés (`pseudo_snapshot='Anonyme'`) sans casser le leaderboard.
- Aucun export automatisé en v1.
- Contact et politique de confidentialité à publier avant mise en production publique.

### 12.4 Mineurs

- Le jeu n'est pas spécifiquement destiné aux mineurs.
- Aucune collecte d'âge.
- L'opérateur TikTok est responsable du respect des règles de la plateforme.
- Les pseudos sont publics : ne pas utiliser d'information personnelle.

## 13. Chaîne d'approvisionnement

- `pnpm install --frozen-lockfile` avec `pnpm-lock.yaml` commité.
- Versions Node 22 LTS et pnpm verrouillées.
- `pnpm audit --prod` en CI.
- Dependabot ou `pnpm audit` hebdomadaire.
- Décembre 2026 : GHSA-v775-f652-7rv6 (`engine.io` < 6.6.12, déni de service sur une erreur d'upgrade) et GHSA-37g9-w4hg-h9qr (`ws` 8.x < 8.23.0, déni de service par réponses pong illimitées), signalées via `socket.io@4.8.4` (dernière version publiée, qui demande encore `engine.io@~6.6.0`). Correctif dans `package.json` (`pnpm.overrides`) : `engine.io@6.6.13` et `socket.io-adapter@2.5.9` (déjà dans les plages de socket.io) ; `ws@8.23.1`, car `engine.io-client@6.6.8` exige encore `ws@~8.21.0`. À part : `cross-spawn@7.1.2` (dev, eslint ; GHSA-ghv9-86vm-4v8m). Pas d'exception d'audit.
- Aucune dépendance CDN dans `index.html`.
- Pas de police distante, pas de script tiers.
- Docker : image de base `node:22-alpine` épinglée par digest en production.
- Build multi-stage ; runtime non-root (`node`).
- `pnpm install --frozen-lockfile --ignore-scripts` dans le stage de build si possible ; `better-sqlite3` est compilé dans le stage de build.
- Scan d'image (Trivy) en CI.
- Gitleaks en CI.
- Aucun secret dans les couches Docker.

## 14. Durcissement du serveur

- `helmet` pour les en-têtes.
- `express.json({ limit: '16kb' })`.
- `server.headersTimeout = 10000`.
- `server.requestTimeout = 15000`.
- `server.keepAliveTimeout = 5000`.
- Désactiver `x-powered-by`.
- Trust proxy configuré explicitement (`1` derrière un reverse proxy unique).
- Timeouts socket.
- Validation de `Origin` pour les upgrades WebSocket en production.
- Arrêt gracieux : cesser d'accepter, fermer les sockets, fermer SQLite.
- Limite de mémoire Node `--max-old-space-size=512`.
- Aucun accès filesystem arbitraire depuis une requête.
- Pas d'exécution de commandes shell avec des entrées utilisateur.

## 15. Sécurité Docker

- Utilisateur non-root.
- `read_only: true` avec volumes inscriptibles pour `/app/data` et `/tmp`.
- Pas de montage du socket Docker.
- Pas de `--privileged`.
- Variables d'environnement via secrets Docker/CI, pas dans l'image.
- Réseau bridge dédié.
- Reverse proxy TLS (Caddy/Nginx) devant l'application.
- `restart: unless-stopped`.
- Healthcheck `/api/health`.

## 16. Réponse à incident

### 16.1 Compromission d'un token de session

1. Supprimer la ligne `player_sessions` correspondante.
2. Vérifier les scores suspects.
3. Informer le joueur si applicable.

### 16.2 Compromission d'`ADMIN_TOKEN`

1. Retirer la variable et redémarrer.
2. Générer un nouveau token.
3. Vérifier les logs des routes admin.
4. Fermer les rooms TikTok suspectes.

### 16.3 Compromission du cookie TikTok

1. Déconnecter la session TikTok.
2. Révoquer la session côté TikTok.
3. Redémarrer le connecteur avec un nouveau cookie.
4. Vérifier qu'aucun cookie n'apparaît dans les logs.

### 16.4 Fuite de la base

1. Isoler le serveur.
2. Restaurer une sauvegarde saine.
3. Supprimer les sessions actives (`DELETE FROM player_sessions`).
4. Notifier selon les obligations légales.

### 16.5 XSS ou dépendance compromise

1. Déployer un correctif ou retirer la dépendance.
2. Invalider toutes les sessions si des tokens ont pu être exfiltrés.
3. Vérifier les CSP reports.
4. Auditer les scores modifiés.

## 17. Checklist avant mise en production

- [ ] `pnpm audit` sans vulnérabilité critique ou high non traitée.
- [ ] Gitleaks sans secret détecté.
- [ ] `ADMIN_TOKEN` aléatoire et stocké hors dépôt.
- [ ] TLS actif, HSTS actif.
- [ ] CSP vérifiée en production, aucun `unsafe-*`.
- [ ] `connect-src` limité au domaine.
- [ ] Cookies TikTok absents des logs.
- [ ] Aucun secret dans le bundle client.
- [ ] `dangerouslySetInnerHTML` absent du code.
- [ ] Rate limits testés.
- [ ] Reconnexion et remplacement de session testés.
- [ ] Leaderboard sans match solo.
- [ ] Sauvegarde et restauration testées.
- [ ] `PRAGMA integrity_check` OK.
- [ ] Conteneur non-root, filesystem read-only.
- [ ] Politique de confidentialité publiée.
- [ ] Contact de signalement disponible.
- [ ] Procédure de rotation des secrets écrite.
