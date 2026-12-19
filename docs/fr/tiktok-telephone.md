# Live TikTok depuis un téléphone

[English](../en/tiktok-phone.md) · [Index](../README.md)

Pour animer un live **depuis un téléphone seulement**, sans ordinateur ni OBS (D-125). Le serveur hébergé lit le chat via TikRelay (clé API configurée côté serveur) ; aucun cookie ou mot de passe TikTok n'est saisi sur le téléphone. Sur le téléphone, vous ouvrez une page du jeu et vous partagez cet écran dans un live TikTok (partage d’écran dans l’application).

**La possibilité de lancer un live en partage d’écran peut dépendre de l’éligibilité du compte** ; nous ne détaillons pas ici les conditions de TikTok.

Les modes ordinateur restent disponibles : [live avec OBS](tiktok-obs.md), [console streamer](console-streamer.md). Le jeu web sans TikTok n’est pas modifié ([guide du joueur](joueur.md)).

## Pas à pas

1. Sur le téléphone, ouvrez le navigateur (Safari, Chrome…) et allez sur `https://<votre-domaine>/?mode=mobile-live`. Vous pouvez ajouter `&lang=fr`, `en` ou `ar`. Gardez le téléphone en **portrait**.
2. Collez l’`ADMIN_TOKEN` et **Déverrouiller**. Le jeton reste dans la page et n’est jamais enregistré. La clé TikRelay est un secret du serveur : ne la collez jamais dans cette page.
3. Saisissez le **`@` du live** que le serveur doit suivre (le vôtre, en général), choisissez CLASSIC ou SUBJECT (catégorie, difficulté), la langue des questions, le temps par question, puis **Connecter le live**.
4. Ouvrez l’application TikTok, démarrez un live en **partage d’écran** si votre compte le permet, et partagez l’écran du navigateur où Encycla est ouvert. Revenez sur la page Encycla pour que les spectateurs voient le jeu.
5. **Démarrer** la partie. Les spectateurs commentent `A`, `B`, `C` ou `D` comme d’habitude.
6. Les grandes commandes en bas peuvent être **masquées** pour que le live montre surtout le jeu ; **Afficher les commandes** les ramène.
7. La page empêche l’écran de s’éteindre tant qu’elle reste au premier plan (`navigator.wakeLock`), et respecte les encoches (`safe-area`). La voix automatique (synthèse vocale du navigateur) est **activée par défaut** ; coupez-la ou réglez-la dans le panneau. S’il n’y a pas de voix pour la langue des questions sur le téléphone, rien n’est lu dans une autre langue.

| Lobby sur le téléphone | Question, commandes masquées |
| --- | --- |
| ![Lobby du live téléphone](../screenshots/mobile-fr-tiktok-live-lobby.png) | ![Question du live téléphone](../screenshots/mobile-fr-tiktok-live-question.png) |

![Live téléphone en arabe, de droite à gauche](../screenshots/mobile-ar-tiktok-live-question.png)

## Ce que l’écran montre

- L’image de la question, les propositions A–D, le chronomètre.
- Le classement des spectateurs TikTok et les **dernières réponses**.
- Le badge `EN DIRECT` / `CHAT HORS LIGNE` et le code du salon.
- Français, anglais ou arabe (mise en page de droite à gauche).
- Composition portrait 9:16, lisible une fois l’écran enregistré.

## Commandes (tactiles)

Connecter un `@` TikTok, démarrer, pause / reprise, question suivante (passer), choix du mode et de la catégorie à la création, voix on/off, fermer le salon. Avec `TIKTOK_ADAPTER=fake`, un simulateur A/B/C/D est aussi présent dans le panneau.

Après une actualisation, il faut à nouveau **Déverrouiller** (`ADMIN_TOKEN` jamais stocké). Les jetons du salon peuvent rester dans le fragment de l’URL (`#token=…`) pour reprendre le fil.

## Limites

- Le navigateur doit rester **visible** (au premier plan) pour que le partage d’écran et le verrouillage d’écran fonctionnent.
- Une seule room TikTok à la fois.
- Le connecteur est le même qu’en mode bureau (non officiel, optionnel, voir [TIKTOK.md](../TIKTOK.md)).
- Les voix sont celles installées sur le téléphone.
