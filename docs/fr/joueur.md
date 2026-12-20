# Guide du joueur

[English](../en/player.md) · [Index](../README.md)

Encycla est un quiz visuel en temps réel : une photo de Wikimedia Commons, quatre réponses, puis l’article Wikipédia correspondant. Ce guide décrit le jeu **web**, sur ordinateur et sur téléphone, **sans TikTok**. Le live TikTok a ses propres guides ([depuis un PC avec OBS](tiktok-obs.md), [depuis un téléphone](tiktok-telephone.md)).

## Ouvrir le jeu

1. Ouvrez l’adresse du serveur (par exemple `https://<domaine>/`).
2. Choisissez la langue de l’interface en haut à droite : Français, English ou العربية. Le choix est mémorisé (`localStorage`, clé `encycla.lang.v1`) et écrit dans l’URL (`?lang=ar`, prioritaire). La langue du navigateur n’est pas utilisée.
3. Saisissez un **pseudo** (2 à 24 caractères). Aucun compte, aucun e-mail : une session anonyme est créée.

![Accueil sur ordinateur](../screenshots/desktop-fr-home.png)

## Comment jouer

### Solo

Sur l’accueil, **Solo CLASSIC** ou **Solo SUJET**. Vous jouez seul. La partie se termine à la perte des trois vies ou à la fin du dernier niveau. Les parties solo **ne sont pas classées** dans le classement global.

### Salon privé

**Créer un salon privé** donne un code à 6 caractères et un lien `/?mode=join&code=…`. Les invités rejoignent le salon (2 à 8 joueurs), chacun se déclare prêt, l’hôte lance la partie. L’hôte peut passer un article pour tout le monde.

![Lobby d’un salon privé](../screenshots/desktop-fr-lobby.png)

### Rejoindre avec un code

**Rejoindre avec un code**, ou ouvrir le lien `/?mode=join&code=…` envoyé par l’hôte.

### Jouer en ligne (matchmaking)

**Jouer en ligne** vous place dans une file. Les joueurs sont regroupés par mode, catégorie et difficulté. En **CONTEST**, la langue n'est pas un critère : un joueur français peut affronter un joueur anglais ou arabe, chacun voyant le même duel dans sa langue. **CONTEST** démarre dès 2 joueurs ; **CLASSIC** et **SUBJECT** restent regroupés par langue, visent 4 joueurs et proposent un vote « petit salon » (2 à 3 joueurs) après 2 minutes d’attente.

![Recherche de joueurs](../screenshots/desktop-fr-matchmaking.png)

## Modes, catégories et difficulté

| | CLASSIC | SUBJECT | CONTEST |
| --- | --- | --- | --- |
| Niveaux | 10 | 1 | 1 |
| Questions | 20 par niveau | 20 | 10 |
| Joueurs | 1 à 8 | 1 à 8 | exactement 2 |
| Catégories | toutes | une seule, choisie | toutes |
| Vies | 3 (rechargées à chaque niveau en solo) | 3 | aucune |
| Difficulté | progressive (Novice → Adventurer → Wizard) | choisie | Adventurer |

Avant de lancer, vous réglez le mode, la **langue des questions**, et pour SUBJECT la catégorie et la difficulté.

![Réglage d’une partie](../screenshots/desktop-fr-setup.png)

Une catégorie n’est proposée en SUBJECT que si elle compte **au moins 100 questions** dans la langue choisie. Les 23 catégories actuelles le dépassent en français, anglais et arabe. Si une catégorie affiche « Bientôt disponible », elle n’a pas encore assez de questions dans cette langue (voir le [guide du contenu](contenu.md)).

## Déroulé d’une question

1. **Répondre** : cliquez, touchez l’écran, ou tapez `A`–`D` / `1`–`4`. Le chronomètre est celui du **serveur**. Une fois verrouillée, la réponse ne peut plus être changée.
2. **Révélation** : la bonne réponse, vos points, vos vies.
3. **Article** : résumé de l’article Wikipédia, crédit de la photo, lien vers l’article. « Continuer » quand vous êtes prêt (la suite démarre automatiquement sinon).
4. **Résultats** : podium et classement de la partie ; **Classement** ouvre le classement global (`/?mode=leaderboard`).

| Question | Révélation | Article |
| --- | --- | --- |
| ![Une question](../screenshots/desktop-fr-question.png) | ![Révélation](../screenshots/desktop-fr-reveal.png) | ![Article](../screenshots/desktop-fr-article.png) |

| Résultats d’un duel | Classement global |
| --- | --- |
| ![Résultats d’un duel](../screenshots/desktop-fr-duel-results.png) | ![Classement](../screenshots/desktop-fr-leaderboard.png) |

**Score** (CLASSIC et SUBJECT) : `points = base + vitesse + série` si la réponse est juste, où `base = 100 × difficulté (1 ; 1,25 ; 1,5) × niveau`, `vitesse` vaut 50 jusqu’à 3 s puis décroît jusqu’à 0 à 13 s, et `série = min(série, 10) × 20`. Une erreur ou l’absence de réponse coûte une vie. **CONTEST** : 1 000 points par bonne réponse, +200 au plus rapide quand les deux ont juste. Détail : [SPECIFICATION.md §7](../SPECIFICATION.md).

## Ordinateur, mobile et PWA

Sur **ordinateur**, les raccourcis sont : `A`–`D` ou `1`–`4` pour répondre, `M` pour couper le son (et la voix), `Échap` pour quitter le salon.

Sur **téléphone**, tout se joue au toucher, sans défilement horizontal requis pour jouer.

| Accueil | Question | Article | Résultats |
| --- | --- | --- | --- |
| ![Accueil mobile](../screenshots/mobile-fr-home.png) | ![Question mobile](../screenshots/mobile-fr-question.png) | ![Article mobile](../screenshots/mobile-fr-article.png) | ![Résultats mobile](../screenshots/mobile-fr-results.png) |

L’application expose un **manifeste** (`/manifest.webmanifest`) et des icônes, y compris une icône *maskable*. Vous pouvez ajouter le site à l’écran d’accueil de votre téléphone. **Il n’y a pas de service worker** : le jeu n’est pas disponible hors ligne.

## Langues et affichage de droite à gauche

- **Français** par défaut, **anglais** (`en`) et **arabe** (`ar`, de droite à gauche).
- En solo et dans les salons ordinaires, le contenu suit la langue choisie pour la partie. En **CONTEST (duel)**, chaque joueur reçoit les questions, réponses, explications et articles dans sa propre langue. Les duels publics et privés peuvent mélanger français, anglais et arabe ; la question, l'ordre des réponses et le score restent communs.
- Traductions : nom de l’article Wikipédia ou libellé Wikidata de la langue ; sinon le nom scientifique (êtres vivants) ; sinon le nom d’origine ; sinon la question n’est pas proposée dans cette langue. **Jamais de français par défaut.** Banque actuelle : 3 329 questions au total, dont 3 320 jouables en anglais et 3 264 en arabe.

| Arabe, ordinateur | Arabe, mobile |
| --- | --- |
| ![Accueil en arabe](../screenshots/desktop-ar-home.png) | ![Question en arabe sur mobile](../screenshots/mobile-ar-question.png) |

## Accessibilité et voix automatique

Les annonces du **lecteur d’écran** (`aria-live`) restent actives, même si la voix est coupée.

La **voix automatique** (synthèse vocale du navigateur, `speechSynthesis`) lit la question, les quatre réponses avec leur lettre, « 10 secondes », « 5 secondes », puis la bonne réponse, dans la langue des questions. Elle est **coupée par défaut** pour les joueurs. L’accueil la propose une fois. Le bouton « voix » de l’en-tête (à côté du son) l’active ou la coupe. « Réglages de la voix » permet de choisir la voix, la vitesse, le volume et la lecture du début de l’article (réglages gardés dans le navigateur). Ce sont les voix de votre appareil, sans service payant. S’il n’y a pas de voix pour la langue des questions (par exemple pas de voix arabe), un avis le dit et **rien n’est lu dans une autre langue**. Avec un lecteur d’écran, laissez la voix coupée.

## Reconnexion

Si vous rechargez la page pendant une partie, vous la retrouvez (reconnexion par session). Après la fin, « Retour à l’accueil » vous sort du salon terminé. En cas de redémarrage du serveur, les salons web de moins de 10 minutes peuvent être restaurés ; le détail est dans le [guide d’hébergement](hebergement.md).

En cas de problème : [Dépannage et FAQ](depannage.md).
