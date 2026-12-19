# Live TikTok depuis un PC, avec OBS

[English](../en/tiktok-obs.md) · [Index](../README.md)

Ce guide décrit le live **depuis un ordinateur**, avec un overlay dans OBS et une console de jeu. Pour un live **depuis un téléphone seulement**, sans PC ni OBS, voir [Live TikTok depuis un téléphone](tiktok-telephone.md). La [référence de la console streamer](console-streamer.md) détaille chaque champ de `/?mode=admin`.

Prérequis côté serveur : `TIKTOK_ENABLED=true` et un `ADMIN_TOKEN` (voir [Configuration](configuration.md)). Pour un vrai live, le connecteur optionnel `tiktok-live-connector` et un cookie de session d’un **compte TikTok dédié** ([TIKTOK.md](../TIKTOK.md), [LICENSES.md](../LICENSES.md) §3).

## 1. Créer la room

1. Ouvrir `https://<votre-domaine>/?mode=admin`.
2. Coller l’`ADMIN_TOKEN` dans « Jeton administrateur », puis **Déverrouiller**. Le jeton reste dans la page et n’est jamais enregistré.
3. Vérifier l’**état du live** : `EN DIRECT` (chat connecté) ou `CHAT HORS LIGNE`, et le live suivi.
4. Saisir le **`@` du live** à suivre (n’importe quel live en cours ; vide = live par défaut `TIKTOK_USERNAME`).
5. Choisir **CLASSIC** ou **SUBJECT** (catégorie, difficulté), la **langue des questions** et le **temps par question** (10 à 30 s).
6. **Créer le salon** : la console affiche le code, le **lien de l’overlay** et le **lien de la console**, avec « Copier » et « Ouvrir ».

![Console streamer](../screenshots/desktop-fr-tiktok-admin.png)

## 2. Mettre l’overlay dans OBS

1. OBS → **Sources** → `+` → **Navigateur**.
2. Coller le lien de l’overlay (`/?mode=overlay&room=CODE#token=…`). Le jeton est dans le fragment `#` : il n’est jamais envoyé au serveur HTTP ni écrit dans ses logs.
3. Largeur × hauteur : **1080 × 1920** pour un live vertical, **1920 × 1080** pour un live horizontal.
4. Cocher « Actualiser le navigateur quand la scène devient active » et **« Contrôler l’audio via OBS »** (la voix arrive alors dans le mixeur d’OBS).
5. L’overlay n’a aucun contrôle : il affiche la question, le chronomètre, le top 10, la réponse et l’article.

![Overlay pendant une question](../screenshots/desktop-fr-tiktok-overlay-question.png)

![Overlay pendant la révélation](../screenshots/desktop-fr-tiktok-overlay-reveal.png)

## 3. Voix automatique et capture audio

La voix (synthèse vocale du navigateur, D-115) est **activée par défaut** sur l’overlay (le lien contient `&voice=1`) et sur la console. Elle lit la question, A/B/C/D, le temps restant et la bonne réponse, dans la langue des questions.

**Option A, voix depuis l’overlay dans OBS.** Dans les propriétés de la source Navigateur, cocher **« Contrôler l’audio via OBS »**. Limite connue : la source Navigateur d’OBS (CEF) n’expose souvent **aucune voix** (`speechSynthesis.getVoices()` vide). Dans ce cas l’overlay reste muet, sans avertissement à l’écran pendant la partie.

**Option B (fiable), voix depuis la console.** Ouvrir le lien de la console dans Chrome ou Edge, régler la voix dans « Voix automatique », puis ajouter dans OBS une source **« Capture audio d’application »** (Windows 10 2004+, OBS 28+) sur ce navigateur, ou laisser OBS capturer l’audio du bureau. Ajouter `&voice=0` à l’URL de l’overlay si OBS y trouve aussi une voix, pour ne pas l’entendre deux fois.

Réglages par URL de l’overlay (jamais enregistrés côté serveur) : `voice=0|1`, `rate=0.5` à `2`, `volume=0` à `1`, `article=1` (lire aussi la première phrase de l’article). Sans voix pour la langue des questions, rien n’est lu dans une autre langue. Si le navigateur exige un clic avant de parler, un bouton « Activer la voix » apparaît (dans OBS : clic droit sur la source → **Interagir**).

Le navigateur sans tête qui a pris les captures de ce dépôt n’a aucune voix : la console y affiche « Ce navigateur ne propose aucune voix de synthèse vocale ».

Détail : [TIKTOK.md — Voix automatique et OBS](../TIKTOK.md).

## 4. Piloter avec la console de jeu

Ouvrir le lien de la console (`/?mode=control&room=CODE#token=…`) sur un téléphone ou un second écran :

- **Démarrer**, **Pause** / **Reprendre**, **Passer** (question ou article), **Fermer** ;
- **Réponse manuelle** : rechercher un spectateur et répondre `A`–`D` à sa place (si le chat a raté un message) ;
- badge `EN DIRECT` / `CHAT HORS LIGNE` : si le chat se coupe, la room se met en pause au prochain moment sûr ; on reprend à la main ;
- panneau **Voix automatique**.

![Console de jeu TikTok](../screenshots/desktop-fr-tiktok-control.png)

## 5. Ce que font les spectateurs

- Commenter **`A`**, **`B`**, **`C`** ou **`D`** (minuscules acceptées, une `@mention` en tête est ignorée). Le premier commentaire valide inscrit le spectateur et compte comme sa réponse ; les suivants sur la même question sont ignorés.
- Les liens, les commentaires ambigus et les réponses tardives sont ignorés sans bruit. Au-delà de 100 spectateurs, les nouveaux sont ignorés.
- Les spectateurs apparaissent sous leur pseudo TikTok (nettoyé) dans le top 10 et le classement final.

## 6. Répéter sans live

Avec `TIKTOK_ADAPTER=fake`, la console streamer affiche « Chat simulé (démo) » et un **simulateur** (pseudo + boutons A/B/C/D). Idéal pour répéter la mise en scène OBS. À ne pas utiliser pour un vrai live.

## 7. Fin du live

**Fermer le salon** (console streamer ou console de jeu) révoque les liens overlay/console et libère la place : **une seule room TikTok à la fois**.

Robustesse du connecteur, checklist manuelle et activation du paquet optionnel : [docs/TIKTOK.md](../TIKTOK.md).
