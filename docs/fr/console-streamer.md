# Console streamer et console de jeu

[English](../en/streamer-console.md) · [Index](../README.md)

Référence des écrans réservés à l’opérateur d’un live TikTok. Pour le déroulé d’un live, voir [depuis un PC avec OBS](tiktok-obs.md) ou [depuis un téléphone](tiktok-telephone.md).

Toutes ces pages sont **protégées**. La console streamer et le live téléphone demandent l’`ADMIN_TOKEN` (collé dans la page, **jamais enregistré**). L’overlay et la console de jeu s’ouvrent avec des jetons propres à la room, placés dans le **fragment** de l’URL (`#token=…`, D-76) : ils n’atteignent pas le serveur HTTP ni ses journaux, et sont révoqués à la fermeture du salon.

## Routes

| URL | Rôle |
| --- | --- |
| `/?mode=admin` | Console streamer : déverrouiller, créer ou fermer la room, copier les liens, simulateur de chat. |
| `/?mode=overlay&room=CODE#token=…` | Overlay OBS, lecture seule. |
| `/?mode=control&room=CODE#token=…` | Console de jeu : démarrer, pause, passer, réponse manuelle, fermer. |
| `/?mode=mobile-live` | Page unique téléphone : jeu + commandes (D-125). |

Une seule room TikTok à la fois. `CONTEST` n’est pas proposé aux spectateurs TikTok.

## Console streamer (`/?mode=admin`)

1. **Jeton administrateur** : la valeur de `ADMIN_TOKEN`. Un jeton refusé affiche une erreur ; le jeton n’est jamais écrit dans `localStorage` ni `sessionStorage`.
2. **État du live** : connecté ou non, `@` suivi, badge « Chat simulé (démo) » si `TIKTOK_ADAPTER=fake`. En cas de coupure : état de reprise, nombre d’échecs, indication si le live semble hors ligne, dernière erreur **expurgée** (pas de cookie, ni clé, ni URL en clair).
3. **Live TikTok à suivre** : `@` de 2 à 24 caractères (`A–Z`, `a–z`, `0–9`, `.`, `_`). Vide = live par défaut `TIKTOK_USERNAME`.
4. **Mode** : CLASSIC ou SUBJECT (catégorie, difficulté), langue des questions, temps par question (10, 15, 20, 25 ou 30 s).
5. **Créer le salon** : le serveur se reconnecte au `@` demandé s’il diffère du live déjà suivi. La room est créée tout de suite ; l’overlay peut afficher « Reconnexion du chat… » jusqu’à la connexion.
6. **Liens** overlay et console, à copier ou ouvrir. Si le salon a été créé ailleurs, les liens ne sont pas réaffichés : vous pouvez seulement le **fermer**.
7. **Simulateur de chat** (mode `fake` uniquement) : pseudo + boutons A/B/C/D.
8. **Voix automatique** : panneau de réglages (voix, vitesse, volume, test).

![Console streamer](../screenshots/desktop-fr-tiktok-admin.png)

API correspondante (bearer `ADMIN_TOKEN`) :

- `GET /api/admin/tiktok` — état.
- `POST /api/tiktok/rooms` — création (corps : mode, catégorie, difficulté, langue, `timerMs`, `liveUsername` facultatif).
- `POST /api/admin/rooms/:code/close` — fermeture.
- `POST /api/admin/tiktok/chat` — injection d’un commentaire, uniquement avec l’adaptateur `fake`.

## Overlay (`/?mode=overlay`)

Lecture seule : logo, code du salon, badge de pause ou de reconnexion, question et image, propositions A–D, chronomètre, top 10, révélation, article, classement final. Aucun bouton de jeu. Paramètres d’URL de la voix : voir [tiktok-obs.md](tiktok-obs.md).

## Console de jeu (`/?mode=control`)

- **Démarrer** (depuis le lobby, si le chat est connecté).
- **Pause** / **Reprendre**. Si le connecteur se coupe, la room passe en pause ; la reprise est manuelle.
- **Passer** une question (les joueurs sans réponse sont hors délai) ou un article.
- **Fermer** le salon (confirmation).
- **Réponse manuelle** : rechercher un spectateur et jouer `A`–`D` à sa place.
- Journal des actions, voix automatique.

![Console de jeu](../screenshots/desktop-fr-tiktok-control.png)

## Page téléphone (`/?mode=mobile-live`)

Une seule page combine l’affichage du jeu et les commandes tactiles. Voir [Live TikTok depuis un téléphone](tiktok-telephone.md).

## Spectateurs

Le premier commentaire valide `A`–`D` pendant `QUESTION` crée le viewer (`provider='tiktok'`) et vaut réponse. Doublons, éliminés, réponses tardives et commentaires ambigus : ignorés. Capacité 100. Une question TikTok va toujours jusqu’à son timer.
