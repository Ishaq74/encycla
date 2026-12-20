<p align="center">
  <img src="public/brand/encycla-logo-on-light.png" alt="Encycla MindMaze" width="420">
</p>

<p align="center">
  <strong>Le jeu de l'encyclopédie visuelle.</strong> Identifiez le sujet de la photo, répondez avant la fin du temps, puis lisez l'histoire derrière l'image.
</p>

<p align="center">
  <a href="https://github.com/Ishaq74/encycla/actions/workflows/ci.yml"><img src="https://github.com/Ishaq74/encycla/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <img src="https://img.shields.io/badge/licence-MIT-blue" alt="Licence MIT">
  <img src="https://img.shields.io/badge/node-22-339933" alt="Node 22">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/langues-fr%20%7C%20en%20%7C%20ar-8b5cf6" alt="fr, en, ar">
</p>

<p align="center"><a href="README.en.md">English version</a> · <a href="docs/README.md">Index de la documentation</a></p>

![Accueil sur ordinateur](docs/screenshots/desktop-fr-home.png)

---

## Qu'est-ce qu'Encycla ?

**Encycla MindMaze** est un quiz visuel multijoueur en temps réel. Chaque question montre une vraie photo de Wikimedia Commons (un animal, un drapeau, un monument, une planète, un plat…) et propose quatre réponses. Après chaque question, l'article Wikipédia correspondant s'affiche : on joue, puis on apprend.

- **3 329 questions** dans **23 catégories** (dont Chiens et chats, Monuments arabes et islamiques, Plats du monde, Villes, Peintres), toutes générées depuis Wikipédia, Wikidata et Wikimedia Commons, avec auteur, licence et permalien de révision ; **aucun contenu inventé**.
- **Trois langues** : français (par défaut), anglais et arabe (mise en page de droite à gauche).
- **Sans TikTok** : solo, salon privé, matchmaking public, sur ordinateur et sur mobile.
- **Avec TikTok Live** : les spectateurs de **n'importe quel live** répondent `A`, `B`, `C` ou `D` dans le chat — depuis un PC avec OBS, ou depuis un téléphone seulement. Le connecteur hébergé recommandé utilise une clé API TikRelay côté serveur, sans cookie de session TikTok.
- **Le serveur fait foi** : score, temps, vies et bonne réponse sont calculés côté serveur. La bonne réponse n'est jamais envoyée avant la révélation.

Le jeu fonctionne **avec et sans TikTok**. TikTok est désactivé par défaut (`TIKTOK_ENABLED=false`) et n'apparaît alors nulle part.

| | CLASSIC | SUBJECT | CONTEST |
| --- | --- | --- | --- |
| Niveaux | 10 | 1 | 1 |
| Questions | 20 par niveau | 20 | 10 |
| Joueurs web | 1 à 8 | 1 à 8 | exactement 2 |
| Joueurs TikTok | jusqu'à 100 | jusqu'à 100 | non proposé |
| Catégories | toutes | une seule, choisie | toutes |
| Vies | 3 (rechargées à chaque niveau en solo) | 3 | aucune |
| Difficulté | progressive (Novice → Adventurer → Wizard) | choisie | Adventurer |

---

## Sommaire de la documentation

Guides complets (chaque mode a son fichier). Français par défaut, anglais en regard.

| Guide | Français | English |
| --- | --- | --- |
| Joueur (web, mobile, PWA, solo, salon, en ligne, langues, voix) | [docs/fr/joueur.md](docs/fr/joueur.md) | [docs/en/player.md](docs/en/player.md) |
| Live TikTok depuis un PC, avec OBS | [docs/fr/tiktok-obs.md](docs/fr/tiktok-obs.md) | [docs/en/tiktok-obs.md](docs/en/tiktok-obs.md) |
| Live TikTok depuis un téléphone | [docs/fr/tiktok-telephone.md](docs/fr/tiktok-telephone.md) | [docs/en/tiktok-phone.md](docs/en/tiktok-phone.md) |
| Console streamer et console de jeu | [docs/fr/console-streamer.md](docs/fr/console-streamer.md) | [docs/en/streamer-console.md](docs/en/streamer-console.md) |
| Auto-hébergement et déploiement | [docs/fr/hebergement.md](docs/fr/hebergement.md) | [docs/en/hosting.md](docs/en/hosting.md) |
| Configuration (variables d'environnement) | [docs/fr/configuration.md](docs/fr/configuration.md) | [docs/en/configuration.md](docs/en/configuration.md) |
| Guide du développeur | [docs/fr/developpeur.md](docs/fr/developpeur.md) | [docs/en/developer.md](docs/en/developer.md) |
| Pipeline éditorial (questions) | [docs/fr/contenu.md](docs/fr/contenu.md) | [docs/en/content.md](docs/en/content.md) |
| Dépannage et FAQ | [docs/fr/depannage.md](docs/fr/depannage.md) | [docs/en/troubleshooting.md](docs/en/troubleshooting.md) |
| Sécurité | [docs/fr/securite.md](docs/fr/securite.md) | [docs/en/security.md](docs/en/security.md) |
| Contribuer | [CONTRIBUTING.md](CONTRIBUTING.md) | [CONTRIBUTING.en.md](CONTRIBUTING.en.md) |
| Journal des changements | [CHANGELOG.md](CHANGELOG.md) | [CHANGELOG.en.md](CHANGELOG.en.md) |
| Index de `docs/` | [docs/README.md](docs/README.md) | [docs/README.en.md](docs/README.en.md) |

Références techniques : [spécification](docs/SPECIFICATION.md), [protocole](docs/PROTOCOL.md), [modèle de données](docs/DATA-MODEL.md), [TikTok](docs/TIKTOK.md), [déploiement](docs/DEPLOYMENT.md), [sécurité](docs/SECURITY.md), [tests](docs/TESTING.md), [UI/UX](docs/UI-UX.md), [ADR](docs/ADR.md), [126 décisions](docs/DECISIONS.md), [licences](docs/LICENSES.md).

---

## Démarrage rapide

### Jouer

Ouvrez l'adresse du serveur, choisissez la langue, saisissez un pseudo (aucun compte). Puis **Solo CLASSIC** / **Solo SUJET**, **Créer un salon privé**, **Rejoindre avec un code**, ou **Jouer en ligne**.

Guide : [docs/fr/joueur.md](docs/fr/joueur.md).

### Animer un live TikTok depuis un PC

1. `TIKTOK_ENABLED=true` et un `ADMIN_TOKEN` (voir [configuration](docs/fr/configuration.md)).
2. Ouvrir `/?mode=admin`, déverrouiller, créer le salon pour le `@` du live.
3. Coller le lien de l'overlay dans une source Navigateur OBS (1080×1920 ou 1920×1080).
4. Piloter depuis la console de jeu (`/?mode=control…`). Les spectateurs commentent `A`–`D`.

Guide : [docs/fr/tiktok-obs.md](docs/fr/tiktok-obs.md).

### Animer un live TikTok depuis un téléphone

Ouvrir `/?mode=mobile-live` dans le navigateur du téléphone, déverrouiller avec l'`ADMIN_TOKEN`, connecter le `@` du live, puis partager cet écran dans un live TikTok (si le compte le permet).

Guide : [docs/fr/tiktok-telephone.md](docs/fr/tiktok-telephone.md).

### Héberger

```bash
git clone https://github.com/Ishaq74/encycla.git && cd encycla
cp .env.example .env
# NODE_ENV=production, PUBLIC_ORIGIN=https://<domaine>, ADMIN_TOKEN, DOMAIN, TRUST_PROXY=true
docker compose --profile proxy up -d --build
```

#### Créer le Web Service sur Render (configuration manuelle)

Dans Render, choisir **New → Web Service** (pas Blueprint), connecter `Ishaq74/encycla`, puis sélectionner la branche `main`. Dans les réglages principaux : runtime **Docker**, région **Frankfurt**, une seule instance, et disque persistant `encycla-data` monté sur `/app/data` (3 Go). Laisser **Root Directory** vide : le dépôt et le Dockerfile sont à la racine.

Renseigner les variables d'environnement dans Render, dans **Environment**, à partir du fichier [env.render](env.render). Ne pas téléverser ce fichier comme secret : c'est un modèle de configuration, pas un fichier de secrets de production. Générer une vraie valeur aléatoire et privée pour `ADMIN_TOKEN` directement dans Render.

#### Formulaire Advanced de Render

Voici quoi mettre dans chaque champ. Les champs non utiles doivent rester vides ou à leur valeur par défaut.

| Champ Render | Valeur à mettre | Pourquoi |
| --- | --- | --- |
| **Secret Files** | **Ne rien ajouter** | Inutile ici : les variables sont saisies dans **Environment**. Ne pas ajouter `.env` ni `env.render` comme Secret File. |
| **Health Check Path** | `/readyz` | **À modifier** si Render affiche `/healthz` par défaut. Encycla expose sa vérification de disponibilité sur `/readyz`. |
| **Registry Credential** | `No credential` | L'image Docker est construite depuis le dépôt public ; aucun registre privé à authentifier. |
| **Docker Build Context Directory** | `.` | Le contexte doit être la racine du dépôt. |
| **Dockerfile Path** | `./Dockerfile` | Le Dockerfile est à la racine. |
| **Docker Command** | **Laisser vide** | Le Dockerfile définit déjà la commande et son entrypoint. Ne pas les remplacer. |
| **Pre-Deploy Command** | **Laisser vide** | Aucune commande de migration préalable n'est nécessaire : SQLite est initialisée par l'application. |
| **Auto-Deploy** | **On Commit** | Déployer automatiquement les changements poussés sur `main`. |
| **Build Filters – Included Paths** | **Ne rien ajouter** | Garder le comportement par défaut : les changements du dépôt peuvent déclencher un build. |
| **Build Filters – Ignored Paths** | **Ne rien ajouter** | Ne pas risquer d'ignorer un fichier nécessaire au build ou au déploiement. |

**En résumé :** le seul champ Advanced à corriger s'il affiche une autre valeur est **Health Check Path**, qui doit être exactement `/readyz`. Le contexte Docker et le chemin du Dockerfile doivent aussi être confirmés comme ci-dessus. Tout le reste reste vide ou par défaut.

Après création, attendre le déploiement puis vérifier que `https://<ton-domaine>/readyz` répond HTTP 200. Garder une seule instance : les salons et certaines limites sont en mémoire. Le disque persistant est indispensable pour conserver la base SQLite et le cache d'images entre les redémarrages.

Guide détaillé : [docs/fr/render.md](docs/fr/render.md). Guide général : [docs/fr/hebergement.md](docs/fr/hebergement.md). Variables : [docs/fr/configuration.md](docs/fr/configuration.md).

### Développer

```bash
pnpm install --frozen-lockfile && cp .env.example .env
pnpm run dev            # client http://localhost:5173 + serveur http://localhost:3000
```

Prérequis : Node.js 22, pnpm 10.28 (`corepack enable`). Guide : [docs/fr/developpeur.md](docs/fr/developpeur.md). Contribution : [CONTRIBUTING.md](CONTRIBUTING.md).

### Ajouter des questions

Seuls les **titres** d'articles de Wikipédia en français sont choisis (`scripts/wikimedia/seeds/`). Tout le reste vient de Wikipédia, Wikidata et Commons : `pnpm data:wikipedia`, puis `pnpm data:validate`.

Guide : [docs/fr/contenu.md](docs/fr/contenu.md).

---

## Captures d'écran

| Accueil | Question | Article | Résultats |
| --- | --- | --- | --- |
| ![Accueil](docs/screenshots/desktop-fr-home.png) | ![Question](docs/screenshots/desktop-fr-question.png) | ![Article](docs/screenshots/desktop-fr-article.png) | ![Résultats d'un duel](docs/screenshots/desktop-fr-duel-results.png) |

| Overlay OBS | Console de jeu | Live téléphone |
| --- | --- | --- |
| ![Overlay](docs/screenshots/desktop-fr-tiktok-overlay-question.png) | ![Console](docs/screenshots/desktop-fr-tiktok-control.png) | ![Live téléphone](docs/screenshots/mobile-fr-tiktok-live-question.png) |

| Arabe (RTL) | Mobile |
| --- | --- |
| ![Accueil en arabe](docs/screenshots/desktop-ar-home.png) | ![Question sur téléphone](docs/screenshots/mobile-fr-question.png) |

Les captures sont prises sur l'application construite (`pnpm docs:screenshots`). Le navigateur sans tête n'a souvent aucune voix : la console peut alors afficher « Ce navigateur ne propose aucune voix de synthèse vocale ».

---

## Qualité

TypeScript strict, 521 tests Vitest, 64 tests Playwright (bureau, Pixel 7, iPhone 14, TikTok simulé, live téléphone, voix), build et démarrage vérifiés sans le paquet TikTok (`pnpm check:no-tiktok`), test de charge, `pnpm audit --prod`, CI complète. Les deux modes (avec et sans TikTok) sont vérifiés à chaque commit.

Limites assumées en v1 : une seule instance, rooms principalement en mémoire (les rooms web de moins de 10 minutes peuvent être restaurées après un redémarrage, D-117 ; pas les rooms TikTok), rate limiting en mémoire, connecteur TikTok non officiel.

---

## Licences et crédits

- **Code** : [MIT](LICENSE), © 2026 Ishaq74 et les contributeurs d'Encycla.
- **Questions et articles** : Wikipédia (fr, en, ar) sous **CC BY-SA 4.0**, libellés Wikidata sous CC0 ; permalien de révision par question et par langue ([CREDITS.md](CREDITS.md)).
- **Images** : Wikimedia Commons, licence propre à chaque fichier (CC0, domaine public, CC BY, CC BY-SA), crédit affiché sous chaque image et listé dans `CREDITS.md`.
- **Marque Encycla** : logo et icônes originaux générés par `pnpm brand`.
- **Polices** : Merriweather, Inter, Noto Sans Arabic, Noto Naskh Arabic (SIL Open Font License).
- **Connecteur TikTok** (optionnel) : `tiktok-live-connector`, **AGPL-3.0-only**, absent de l'image par défaut.
- **Sons** : synthétisés en WebAudio, aucun fichier audio.

Détail : [docs/LICENSES.md](docs/LICENSES.md). Journal : [CHANGELOG.md](CHANGELOG.md).
