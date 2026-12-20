# Journal des changements

[English](CHANGELOG.en.md)

Le paquet reste en `0.0.0` : ce journal suit les décisions ([DECISIONS.md](docs/DECISIONS.md), D-01 à D-126) et les commits sur `main`, pas un schéma de versions sémantiques.

## 2026-12-02

- **Nettoyage des reliquats** (D-126) : suppression de `GEMINI_API_KEY`, de l'extracteur et de l'archive de questions du prototype, de la table `questions_pending`, et de dépendances ou symboles inutilisés.
- **Live TikTok depuis un téléphone** (D-125) : page unique `/?mode=mobile-live`, protégée par `ADMIN_TOKEN`, commandes tactiles masquables, verrouillage d’écran, composition 9:16, fr/en/ar et RTL, tests e2e Pixel 7 et iPhone 14.
- **Correctifs d’audit** : `pnpm.overrides` pour `engine.io` 6.6.13, `socket.io-adapter` 2.5.9 et `ws` 8.23.1 (GHSA-v775-f652-7rv6, GHSA-37g9-w4hg-h9qr) ; `cross-spawn` 7.1.2 en dev.
- **Documentation** : guides séparés par mode (`docs/fr/`, `docs/en/`), README devenu sommaire, `CONTRIBUTING.md`, ce journal, vérification des liens (`pnpm docs:links`).

## 2026-11-25

- **Six nouvelles catégories** puis fusion **Chiens et chats** (D-122, D-124) : monuments arabes et islamiques, plats du monde, villes, peintres, plus d’inventions et d’écrivains ; les races de chien et de chat forment une seule catégorie (150 questions en fr et en, 141 en ar). Banque : **3 329** questions, **23** catégories.
- **Observabilité** (D-123) : journaux d’accès JSON avec `X-Request-Id`, sondes `GET /healthz` et `GET /readyz`, métriques Prometheus `GET /metrics` protégées par `ADMIN_TOKEN`.
- **Connecteur TikTok plus robuste** (D-121) : délai de connexion, reprise plus lente si le live est hors ligne, erreurs expurgées, déduplication des `msgId`, script `pnpm check:no-tiktok`.
- **Distracteurs et images proches** (D-120) : même genre taxonomique en dernier recours ; empreinte perceptuelle pour ne pas proposer deux images trop semblables.

## 2026-11-18

- Sauvegardes SQLite à chaud avec rotation et restauration vérifiée (D-119).
- Limites de débit par route et par session, adaptées aux IP partagées (D-118).
- Les salons web en cours de moins de 10 minutes survivent à un redémarrage (D-117) ; les rooms TikTok ne sont pas restaurées.
- Jetons `/img` signés et opaques, valides après un redémarrage (D-116).
- Voix automatique par synthèse vocale du navigateur, sans repli vers une autre langue (D-115).
- Tests e2e des deux modes (web sans TikTok, live en chat simulé), y compris Pixel 7 et iPhone 14 (D-114).
- Console streamer `/?mode=admin` et suivi de **n’importe quel live** (D-113), chat simulé (`TIKTOK_ADAPTER=fake`).
- Marque Encycla générée depuis le code, icônes _maskable_, `og:image` (D-111) ; règles de noms d’origine (D-109, D-110, D-112).

## 2026-11-16

- Interface en français, anglais et arabe (RTL), langue du salon et matchmaking par langue.
- Générateur de questions Wikipédia / Wikidata / Wikimedia Commons ; seuil SUBJECT à 100 questions par langue.
- Client joueur, overlay OBS, console de jeu, file de matchmaking, moteur et rooms côté serveur.
- Connecteur TikTok optionnel, build de production, Docker, CI, en-têtes de sécurité, test de charge.

## 2026-10-22

- Premier commit du projet (décisions initiales D-01 et suivantes).
