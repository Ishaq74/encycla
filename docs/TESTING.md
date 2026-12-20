# Encycla — Stratégie de tests et critères de qualité

- Version : 1.0
- Date : 2026-10-22
- Statut : exigences de vérification
- Règles : [SPECIFICATION.md](SPECIFICATION.md)
- Protocole : [PROTOCOL.md](PROTOCOL.md)
- Données : [DATA-MODEL.md](DATA-MODEL.md)

## 1. Objectifs

1. Prouver que le moteur applique exactement les règles, sans I/O.
2. Prouver que le serveur ne fuit jamais la bonne réponse.
3. Prouver que les scores et le leaderboard sont justes et durables.
4. Prouver que les reconnexions, pauses et abandons ne bloquent pas une room.
5. Prouver que le client reflète l'état serveur sans recalculer les règles.
6. Prouver que le jeu reste utilisable au clavier et avec un lecteur d'écran.
7. Rendre chaque régression reproductible localement et en CI.

## 2. Pyramide

| Niveau | Part | Temps cible | Outil |
| --- | --- | --- | --- |
| Unitaire moteur | ~55 % | < 3 s | Vitest |
| Unitaire serveur/client | ~20 % | < 5 s | Vitest |
| Intégration serveur | ~15 % | < 20 s | Vitest + Socket.io client |
| E2E navigateur | ~7 % | < 2 min | Playwright |
| Charge et sécurité | ~3 % | manuel/CI nocturne | scripts dédiés |

Règles :

- Pas de réseau réel dans les tests unitaires.
- Pas de `sleep` arbitraire ; timers fake ou attentes déterministes.
- Pas de base de production dans les tests.
- Chaque bug corrigé ajoute un test de régression nommé.

## 3. Outils et commandes

Les commandes sont celles de `package.json` : `pnpm lint`, `pnpm typecheck`, `pnpm test` / `test:coverage` (Vitest, y compris les tests d'intégration Socket.io), `pnpm test:e2e`, `pnpm test:load`, `pnpm data:validate`.

- Node 22.
- TypeScript strict.
- Vitest avec `environment: 'node'` pour le serveur, `jsdom` pour les composants client.
- Playwright avec Chromium ; Firefox/WebKit en CI nocturne.
- `@testing-library/react`.
- `axe-core` via `@axe-core/playwright`.
- Pas de snapshot massif ; snapshots ciblés sur les vues critiques.

## 4. Déterminisme

### 4.1 Injections obligatoires

Le moteur reçoit :

```ts
interface EngineDeps {
  now: () => number;
  random: () => number;
  questionProvider: QuestionProvider;
  idFactory: () => string;
  logger: Logger;
}
```

- `now` : horloge fake dans les tests.
- `random` : séquence déterministe pour le shuffle et les IDs.
- `questionProvider` : fixture contrôlée.
- `idFactory` : IDs lisibles (`p1`, `q1`, ...).
- Aucun `Date.now()`, `Math.random()` ou `crypto.randomUUID()` direct dans le moteur.

### 4.2 Timers

- `vi.useFakeTimers()` pour les transitions.
- Avancer le temps avec `vi.advanceTimersByTime(ms)`.
- Ne jamais attendre un vrai timer en unitaire.
- En intégration, utiliser une horloge injectable côté serveur ou des timers courts (< 100 ms) avec `waitFor`.
- Les tests de pause vérifient que le temps de pause n'est pas compté.

### 4.3 Fixtures

- `tests/fixtures/questions.ts` génère 200 questions déterministes pour CLASSIC.
- 100 questions par catégorie pour SUBJECT (Fauna et Flora seulement dans les fixtures).
- 10 questions pour CONTEST.
- Chaque question a un `correctIndex` varié, jamais toujours B.
- Les articles contiennent des caractères accentués, des apostrophes et des paragraphes.
- Les fixtures ne sont jamais importées en production.

## 5. Tests unitaires du moteur

### 5.1 Scoring CLASSIC/SUBJECT

| Cas | Attendu |
| --- | --- |
| Novice L1, 0 ms, série 0 | 150 |
| Novice L1, 3 000 ms, série 0 | 150 |
| Novice L1, 3 001 ms, série 0 | 150 |
| Novice L1, 8 000 ms, série 0 | 125 |
| Novice L1, 13 000 ms, série 0 | 100 |
| Novice L1, 25 000 ms, série 0 | 100 |
| Adventurer L5, 8 000 ms, série 3 | 710 |
| Wizard L10, 14 000 ms, série 12 | 1700 |
| Série 10 puis correcte | bonus plafonné à 200 |
| Mauvaise réponse | 0, série 0, vie -1 |
| Timeout | 0, série 0, vie -1 |
| Réponse après échéance | rejet, traitée en timeout à la résolution |
| Arrondi `.5` | arrondi au plus proche, test explicite |

Vérifier que `basePoints` est arrondi une seule fois et que le bonus de vitesse ne devient jamais négatif.

### 5.2 Scoring CONTEST

- Seul correct : 1000.
- Deux corrects : +200 au plus rapide.
- Trois corrects : +200 au plus rapide uniquement.
- Égalité exacte : +200 à tous les ex æquo.
- Aucun correct : 0 pour tous.
- Pas de série, pas de vie, pas de multiplicateur.

### 5.3 Départage

Ordre testé avec des joueurs artificiels :

1. survivant avant éliminé ;
2. score ;
3. corrects ;
4. erreurs + timeouts croissants ;
5. temps total ;
6. ordre d'arrivée ;
7. égalité.

Tester chaque niveau de départage isolément et un cas combiné.

### 5.4 Vies et élimination

- 3 mauvaises réponses : éliminé.
- 2 mauvaises + 1 timeout : éliminé.
- Bonne réponse après 2 erreurs : reste à 1 vie.
- Joueur éliminé ne peut plus répondre.
- Joueur éliminé ne bloque pas la résolution.
- Solo éliminé : match terminé.
- Room web avec 2 joueurs, un éliminé : match terminé.
- Room web : tous éliminés sur la même question → classement par score.
- `winning_player_id` = premier du classement final, `NULL` si égalité parfaite.
- TikTok : 0 ou 1 actif ne termine pas le match ; les viewers peuvent rejoindre à chaque `QUESTION`.
- TikTok : fin naturelle avec `player_count=0` → match `abandoned`.
- Vies solo rechargées à `LEVEL_COMPLETE`.
- Vies room non rechargées.
- Room web à 2 : une déconnexion dans la fenêtre de 30 s ne termine pas immédiatement le match ; le joueur peut revenir.
- Déconnecté non revenu à la résolution : timeout, sans bloquer l'avancement.
- Déconnecté >30 s en partie : `FORFEITED` ; si la room web passe sous 2 actifs, fin de match.
- `CONTINUE` d'un déconnecté non requis ; le timeout de phase avance.
- Forfait conserve le score mais exclut du classement des survivants.
- `ROOM_LEAVE` en partie : `FORFEITED`, score conservé, joueur retiré de la room et absent de `finalRanking`.
- Forfait par expiration de reconnexion : reste membre en lecture seule, marqué `FORFEITED`, présent dans `finalRanking`.
- Joueur `FORFEITED` expiré en lecture seule ne peut plus répondre (`PLAYER_FORFEITED`).
- Solo quitté ou expiré : match `abandoned`.
- `finalRanking` à `MATCH_OVER` : un rang par joueur membre, forfaits par déconnexion inclus, ordre ADR-005.
- Égalité parfaite au premier rang : rangs partagés, `tied=true`, `winnerId=null`.
- Victoire unique : `winnerId` = joueur de rang 1.
- Match abandonné : `finalRanking=[]`, `winnerId=null`.

### 5.5 Machine à états

- Toutes les transitions de la table de spécification.
- Événement invalide dans chaque phase.
- `COUNTDOWN` → `QUESTION` après exactement 3 000 ms.
- `REVEAL` → `ARTICLE` après 2 500 ms.
- `ARTICLE` → question suivante après tous les `CONTINUE`.
- `ARTICLE` → timeout 30 s en web, 8 s en TikTok.
- `LEVEL_COMPLETE` → timeout 15 s.
- `PAUSED` mémorise la phase et le temps restant.
- `PAUSED` ne fait pas avancer le timer.
- Reprise recalcule l'échéance.
- Pause auto-reprise après 120 s (rooms privées et solo).
- `HOST_SKIP` interdit en `QUESTION` pour un host privé.
- `HOST_SKIP` autorisé en `ARTICLE`/`LEVEL_COMPLETE` pour un host privé.
- `HOST_SKIP` autorisé en `QUESTION` pour le control TikTok.
- `HOST_SKIP` refusé en `REVEAL` pour le control TikTok.
- `HOST_CLOSE` autorisé pour un host privé en lobby et en partie (abandon).
- Solo : pause/resume autorisés, skip/close refusés.
- Room publique : aucun contrôle host.
- TikTok : `ROOM_JOIN` par code → `ROOM_NOT_FOUND`.
- TikTok : `GAME_START` avec 0 viewer accepté ; le match reste jouable.
- TikTok : `GAME_START` avec connecteur déconnecté refusé (`TIKTOK_NOT_CONNECTED`).
- Première réponse TikTok : création du score et incrément de `player_count`.
- Fin de match : plus de question générée.
- Fin naturelle : dernière question → `REVEAL` → `ARTICLE` final → `MATCH_OVER`.
- Fin anticipée web/solo (élimination, < 2 actifs) : `REVEAL` → `MATCH_OVER`, sans article.
- TikTok : jamais de fin anticipée sur < 2 actifs ; `HOST_CLOSE` ou fin naturelle uniquement.
- TikTok : déconnexion du connecteur → `tiktokConnected=false`, `PAUSED` au point sûr, sans auto-reprise ; `HOST_RESUME` puis réponse manuelle possibles.
- TikTok : déconnexion pendant `COUNTDOWN` → countdown terminé, puis `PAUSED` à l'entrée en `QUESTION`.
- `tiktokConnected` vaut `true` après connexion, `false` après déconnexion/reconnexion en cours, et toujours `false` en web.

### 5.6 Questions

- Tirage sans répétition dans une room.
- Mélange Fisher-Yates reproductible avec un RNG fixe.
- `correctIndex` suit le mélange.
- Aucune option dupliquée.
- Difficulté correcte par niveau CLASSIC.
- Difficulté fixe SUBJECT/CONTEST.
- Recycle des plus anciennes quand la banque est épuisée.
- `usedQuestionIds` propre à chaque room.
- Question de la bonne catégorie en SUBJECT.
- 20 questions par level, 10 en CONTEST.
- Une question résolue compte même si tout le monde a timeout.

### 5.7 Matchmaking

- File par clé `mode|difficulty|category`.
- CONTEST : 2 joueurs → room immédiate.
- CLASSIC : 4 joueurs → room immédiate.
- 2 joueurs après 120 s → proposition.
- 3 joueurs après 120 s → proposition.
- Majorité stricte 2/3 → room avec 2.
- 1/3 → pas de room, timer réinitialisé.
- Non-réponse = refus.
- 4e joueur pendant le vote → annulation et room normale.
- Déconnexion d'un votant → quorum inchangé, non-réponse = refus.
- Acceptants < 2 → pas de room.
- Le vote ne peut pas être rejoué.
- Un joueur ne peut pas voter deux fois.
- La cible atteinte avant 120 s annule la proposition.
- Annulation du `COUNTDOWN` public : joueurs restants remis en file.

### 5.8 Reconnexion

- Déconnexion < 30 s : état conservé.
- Réponse verrouillée conservée.
- Timer continue pendant la déconnexion.
- Déconnexion > 30 s : forfait.
- Reconnexion avec un nouveau socket : l'ancien est remplacé.
- Deux onglets : le dernier gagne.
- Host quitte le lobby : transfert au plus ancien.
- Host quitte en partie privée : la partie continue.

## 6. Tests du serveur

### 6.1 API HTTP

- Création de session valide.
- Pseudo invalide (vide, 1 caractère, 21 caractères, HTML, contrôle).
- Token absent/invalide/expiré.
- Création de room CLASSIC/SUBJECT/CONTEST.
- SUBJECT avec catégorie insuffisante.
- Capacité de room.
- Rejoindre une room inconnue/pleine/démarrée.
- File : join, doublon, leave, position.
- Leaderboard : filtres, limite, offset, données absentes.
- Config : catégories et seuils.
- Health : DB OK/dégradée ; en dégradé, `db=disabled`, `status=degraded`, `questions=ok` si le JSON est valide **et** les seuils sont atteints, sinon `questions=degraded`.
- SQLite indisponible : serveur opérationnel, questions JSON, partie jouable, leaderboard `PERSISTENCE_DISABLED`.
- SQLite corrompue au boot : `quick_check` échoue, bascule dégradée, aucune écriture tentée.
- Quota de pseudo : 2 et 24 graphèmes acceptés, 25 refusés.
- Pseudos identiques : `displayName` désambiguïsé par le serveur, `pseudo` inchangé.
- Admin : token absent, invalide, valide.
- TikTok : création avec/sans admin, mode désactivé.
- Corps > 16 Ko rejeté.
- JSON malformé rejeté.

### 6.2 Authentification et autorisation

Matrice complète de la section 4 de [SECURITY.md](SECURITY.md) :

- Joueur non membre ne peut pas envoyer `ANSWER`.
- Joueur ne peut pas répondre pour un autre.
- Host public ne peut pas pause/skip/close.
- Host privé ne peut pas répondre manuellement.
- Overlay ne peut pas envoyer d'action.
- Control ne peut pas répondre à la place d'un joueur sauf `HOST_MANUAL_ANSWER`.
- Admin ne peut pas rejoindre une room.
- Token overlay d'une room ne fonctionne pas sur une autre.
- Token control ne fonctionne pas comme overlay.
- Session révoquée : socket déconnecté au prochain événement.
- Aucune IP ni user-agent écrit dans `player_sessions` ni dans les logs.

### 6.3 Non-fuite de la réponse

Pour chaque phase :

- `QUESTION` : `question` sans `correctIndex`, sans `reveal`, sans `results`.
- `REVEAL` : `subject`, `questionText`, `options`, `correctIndex`, `results` et `articleBody` présents ; `question` null.
- `ARTICLE` : `reveal` autoportant présent, article et réponse présents.
- `MATCH_OVER` : dernier reveal présent, `finalRanking` et `winnerId` présents et cohérents avec `players`.
- Aucun snapshot `LOBBY`, `COUNTDOWN`, `QUESTION` ou `PAUSED` depuis `QUESTION` ne contient `correctIndex`.
- Les erreurs ne contiennent jamais la réponse.
- Les logs de test ne contiennent pas la réponse en clair pour un joueur non autorisé.
- Une requête HTTP ne permet pas de lire une question non révélée.

### 6.4 Protocole

- `stateVersion` strictement croissante.
- Un client qui reçoit une version ancienne l'ignore (test client).
- `PLAYER_LOCKED` n'incrémente pas la version.
- `ANSWER` sans `questionId` rejeté.
- `ANSWER` avec un `questionId` périmé rejeté.
- `ANSWER` après échéance rejeté.
- Deuxième `ANSWER` rejeté.
- `CONTINUE` avec token périmé rejeté.
- `CONTINUE` deux fois : idempotent ou rejeté explicitement.
- Ack d'erreur contient `code`, `message`, `requestId`.
- `TIMER_SYNC` cohérent avec `phaseEndsAt`.
- Reconnexion : `SESSION_READY` + snapshot.
- Remplacement : `SESSION_REPLACED`.
- Room fermée : `ROOM_CLOSED`.
- Aucun événement d'une room ne fuit vers une autre.

### 6.5 Persistance

- Migration sur base vide.
- Migration idempotente.
- Migration dans le désordre : refus.
- Match créé en `in_progress` avec scores `playing`.
- `COUNTDOWN` annulé : match `abandoned`, scores `abandoned`, `ROOM_CLOSED` reason `MATCH_CANCELLED`.
- Révélation met à jour les compteurs.
- Fin de match : `completed`, `ended_at`, `finalized_at`.
- Redémarrage : `in_progress` → `abandoned`.
- Un match abandonné n'apparaît pas au leaderboard.
- Un match solo n'apparaît pas.
- Un match TikTok avec `player_count < 2` n'apparaît pas.
- Un forfait n'apparaît pas.
- Un éliminé apparaît.
- Leaderboard stable et trié.
- Filtres mode/source.
- Token brut absent de la base.
- Hash de token unique.
- Sessions expirées purgées.
- Import atomique : une erreur ne laisse pas de questions partielles.
- Suppression d'une question du JSON la retire de la base.

### 6.6 Transactions et concurrence

- Deux `ANSWER` simultanés du même joueur : un seul accepté.
- Deux résolutions simultanées : une seule écriture.
- Deux créations de room avec le même code : une seule réussit.
- Deux imports simultanés : un seul commit.
- Un crash simulé entre deux écritures ne laisse pas de score final incohérent.
- Le moteur ne dépend pas de l'ordre des messages réseau.

## 7. Tests d'intégration temps réel

Serveur réel sur un port éphémère, SQLite temporaire, clients Socket.io réels.

Scénarios :

1. **Solo CLASSIC complet simulé** : 200 questions, timers accélérés, score final.
2. **Room privée 2 joueurs** : lobby, ready, start, 20 questions, révélation, article, level suivant.
3. **Room publique CONTEST** : file, match immédiat, 10 questions, classement.
4. **Room publique CLASSIC** : 4 joueurs, auto-start.
5. **Small room** : 3 joueurs, vote, room à 2.
6. **Reconnexion** : coupure, retour, snapshot identique.
7. **Remplacement d'onglet** : ancien socket fermé.
8. **Élimination** : joueur éliminé ne bloque pas.
9. **Timeout global** : tous les joueurs timeouts, article, vie -1.
10. **Pause/reprise** : temps restant conservé.
11. **Host quitte le lobby** : transfert.
12. **Leaderboard après match** : visible via HTTP.
13. **Redémarrage** : match en cours abandonné.
14. **TikTok simulé** : adaptateur de chat injecté, viewers A/B/C/D, overlay, control.
15. **Overlay/control** : lecture seule, tokens invalides.
16. **Rate limit** : 11e événement/s rejeté.

Chaque scénario vérifie :

- les snapshots reçus ;
- l'absence de `correctIndex` avant `REVEAL` ;
- les scores finaux ;
- les lignes SQLite ;
- l'absence de timer orphelin après fermeture.

## 8. Tests client

### 8.1 Store

- Applique un snapshot.
- Ignore une version plus ancienne.
- Ne calcule jamais de score.
- Ne déduit jamais la bonne réponse.
- Gère `SESSION_READY`, `ROOM_STATE`, `TIMER_SYNC`, `ERROR`.
- Réinitialise l'état à la sortie.

### 8.2 Composants

- Lobby : code, joueurs, prêt, start host.
- Question : 4 options, timer, clavier A/B/C/D.
- Reveal : bonne réponse, explication, points.
- Article : paragraphes, image, bouton continuer.
- Level complete : bilan, vies rechargées en solo.
- Match over : classement depuis `finalRanking`, `winnerId`, Draw, match abandonné, pas de recalcul client.
- Leaderboard : filtres, états vide/erreur.
- Overlay : pas de contrôles, top 10 final depuis `finalRanking`, badge `Chat reconnecting…` quand `tiktokConnected=false`.
- Control : boutons host, token absent, badge `LIVE`/`CHAT OFFLINE` selon `tiktokConnected`.
- Sound : mute persistant.

### 8.3 Accessibilité

- axe-core sur chaque vue.
- Navigation clavier complète.
- Focus visible.
- `aria-live` annonce les phases.
- Options avec `aria-label`.
- Timer annoncé à 10 s, 5 s, 0.
- Contraste AA.
- `prefers-reduced-motion`.
- Aucun piège de focus.
- Test manuel NVDA (Windows) et VoiceOver (macOS) avant release.

### 8.4 Responsive

- 360×640, 768×1024, 1280×720, 1920×1080.
- Aucun débordement horizontal.
- Cibles ≥ 44 px.
- Overlay 1920×1080 uniquement.

## 9. Tests E2E Playwright

### 9.1 Parcours

1. Créer une session, jouer un solo CLASSIC accéléré.
2. Deux contextes navigateur : room privée, réponses différentes, révélation, classement.
3. File publique CONTEST : deux contextes, match, score.
4. Reconnexion : couper le contexte, revenir, vérifier le score.
5. Recharger la page en pleine question : snapshot restauré.
6. Leaderboard : match terminé visible.
7. SUBJECT désactivé si catégorie insuffisante.
8. Overlay/control : ouvrir avec tokens, vérifier les contrôles.
9. Mobile : jouer une question au clavier tactile.
10. Erreur réseau : message clair, pas d'écran blanc.

### 9.2 Règles

- Un seul worker pour les scénarios multi-joueurs.
- Serveur de test avec banque accélérée et timers courts.
- Pas de dépendance à TikTok réel.
- Capture d'écran et trace uniquement en échec.
- Retry 0 en local, 1 en CI.
- Aucun `waitForTimeout` arbitraire.

## 10. Tests de charge

### 10.1 HTTP

- 200 requêtes/s pendant 60 s sur `/api/config` et `/api/health`.
- 50 créations de session/s.
- p95 < 100 ms, p99 < 250 ms.

### 10.2 Socket

- 200 rooms × 8 joueurs = 1 600 sockets.
- 10 questions par room, réponses étalées.
- Aucun message perdu, aucun timer en double.
- Mémoire < 512 Mo.
- p95 de broadcast < 50 ms.

### 10.3 TikTok

- 100 viewers, 50 commentaires/s.
- 101e viewer ignoré, capacité stable.
- Parser < 1 ms par commentaire.
- Aucun crash, déduplication correcte.
- Backoff du connecteur.

La charge n'est pas un critère de release v1, mais un test de non-régression nocturne.

## 11. Tests de sécurité

- `pnpm audit` et Gitleaks en CI.
- Aucun secret dans le client : pas de variable `VITE_` secrète, `vite.config.ts` ne définit aucune clé.
- Injection HTML dans pseudo et article : rendu texte.
- `javascript:` dans une URL d'image : rejet.
- IDOR : token d'une room sur une autre.
- Réponse pour autrui.
- Rejeu d'un `ANSWER` après révélation.
- Rejeu d'un `CONTINUE`.
- Force brute de code de room : rate limit.
- Création massive de sessions : rate limit.
- En-têtes CSP/HSTS vérifiés.
- Cookies absents.
- Tokens absents des logs.
- Test de remplacement de session.
- Test de révocation admin.
- Test de room fermée.

## 12. Tests de données

- `data/questions.json` valide.
- 4 options uniques.
- `correctIndex` varié.
- Aucun HTML.
- URLs HTTPS et allowlist.
- Aucun doublon de `contentHash`.
- IDs uniques.
- Comptes par catégorie exacts.
- Seuil CLASSIC 200.
- Seuil SUBJECT 20.
- Import puis relecture : hash identique.
- Une question retirée disparaît de la base.
- Une question modifiée met à jour la base.

### 12.1 Langues

- Chaque question a une traduction `en` et `ar`, ou une raison `unavailable` (jamais les deux) : 4 options distinctes, la bonne réponse au même index que le français, `provenance` et `optionLanguages` cohérentes.
- Aucun texte français dans une room arabe (D-108) : libellés `wikipedia`/`wikidata` en arabe, noms scientifiques `la`, noms d'origine jamais `ar`, un libellé identique au français n'est qu'un nom d'origine ; question et explication en arabe. Même contrôle en anglais.
- Un article est un permalien de la langue qu'il cite ; `other-language` ne cite jamais la langue de la room.
- SUBJECT par langue : chaque catégorie a au moins 110 questions dans chaque langue (marge de 10 %, D-109).
- Aucun nom d'origine de plus de 24 caractères dans une autre écriture que le latin ; Wat Arun s'affiche « Wat Arun » en arabe ; aucune désignation de classe (« Side-blown flutes ») comme nom d'origine (D-110).
- Générateur (`tests/data/forms.test.ts`) : échelle des libellés, options uniformément latines, retrait quand la réponse détonnerait, doublons, ordre des articles de repli, affinité de forme des distracteurs.
- Un même libellé français est traduit de la même façon partout (< 1 % d'exceptions dues aux collisions).
- Alt et crédit d'image traduits ; l'alt ne contient jamais la réponse (mot entier, Unicode).
- Chaque question et chaque alt des seeds a une traduction anglaise et arabe.
- Serveur : `localizeQuestion`, même permutation des options dans les trois langues, `textLanguage` de l'article d'une autre langue, questions non proposées exclues du tirage et des décomptes (`config.categories[].languages`), `optionForms` dans l'ordre affiché, `language` sur solo/rooms/queue ; les duels mélangent les langues, tirent dans l'intersection des traductions et projettent question/révélation par joueur.
- Client : parité des trois dictionnaires (clés, variables, formes de pluriel CLDR), pluriels fr/en/ar, ordre de priorité `?lang=` > `localStorage` > fr, `<html lang dir>`, axe dans les trois langues, `lang`/`dir` du contenu, article d'une autre langue (avis, lien), noms latins en `<bdi lang="la" dir="ltr">` italique, noms d'origine isolés.
- E2E : défaut français, persistance, miroir RTL, 360 px sans défilement horizontal, partie solo en arabe.

## 13. Couverture

Seuils bloquants dans `vitest.config.ts` :

```ts
coverage: {
  provider: 'v8',
  thresholds: {
    'server/game/**': { branches: 95, lines: 95, functions: 95 },
    'server/**': { branches: 80, lines: 80, functions: 80 },
    'client/**': { branches: 70, lines: 70, functions: 70 }
  }
}
```

- Les fichiers de types, migrations et scripts exclus.
- La couverture n'est pas une fin en soi : les règles critiques doivent avoir des tests explicites même si couvertes indirectement.
- Mutation testing (Stryker) sur `server/game` est optionnel, non bloquant en v1.

## 14. CI

Pipeline sur chaque PR :

1. `pnpm install --frozen-lockfile`
2. `pnpm run lint`
3. `pnpm run typecheck`
4. `pnpm run data:validate`
5. `pnpm run test:coverage`
6. `pnpm run build`
7. `pnpm run test:e2e` (Chromium, mobiles, TikTok simulé)
8. Gitleaks
9. `pnpm audit --prod`
10. `pnpm run check:no-tiktok` et `pnpm run docs:links` (job `verify`).

Nightly :

- Playwright Firefox/WebKit.
- Tests de charge.
- Scan Docker (Trivy).
- Mutation testing optionnel.

Une PR ne peut pas être mergée si lint, typecheck, tests ou build échouent.

## 15. Politique de flakiness

- Un test instable est corrigé ou supprimé, jamais ignoré silencieusement.
- `test.skip` interdit sans issue et date.
- Retry CI maximum 1 pour E2E uniquement.
- Les tests de temps utilisent une horloge injectable.
- Les tests réseau utilisent `waitFor` sur un état, pas un délai.
- Un test qui échoue 2 fois en 24 h est mis en quarantaine et assigné.

## 16. Matrice de traçabilité

| Exigence | Tests |
| --- | --- |
| Room privée complète | 5.5, 7.2, 9.1.2 |
| Matchmaking public | 5.7, 7.3-7.5 |
| Non-fuite de la réponse | 6.3, 11 |
| Score exact | 5.1-5.3 |
| Vies et élimination | 5.4, 7.8 |
| Reconnexion | 5.8, 7.6-7.7, 9.1.4 |
| Pause | 5.5, 7.10 |
| Persistance | 6.5, 7.13 |
| Leaderboard | 6.5, 9.1.6 |
| TikTok | 7.14, 10.3, 17 |
| Overlay/control | 7.15, 9.1.8 |
| Accessibilité | 8.3, 9.1.9 |
| Sécurité | 11, CI |
| Données | 12, CI |

## 17. Tests manuels TikTok

À faire sur un compte secondaire, jamais en direct :

1. Connexion du connecteur.
2. Réception d'un commentaire simple.
3. `A`, `a.`, `@user B` acceptés.
4. `AB`, `réponse A`, URL rejetés.
5. Deux réponses du même viewer : une seule comptée.
6. 100 viewers simulés.
7. Coupure réseau du connecteur : backoff visible.
8. Reprise après reconnexion.
9. Pause/reprise depuis la console.
10. Réponse manuelle.
11. Overlay dans OBS : lisibilité, timer, top 10.
12. Fin de match et classement.
13. Aucun cookie dans les logs.
14. Aucun lag supérieur à 2 s entre chat et overlay.

## 18. Definition of Done

Une fonctionnalité est terminée si :

- le comportement est spécifié ;
- les tests unitaires et d'intégration passent ;
- la couverture ne baisse pas ;
- l'accessibilité de base est vérifiée ;
- aucun secret n'est introduit ;
- la doc est à jour ;
- le comportement est identique en production et en test ;
- les cas d'erreur ont un code et un message ;
- le code est reviewé.


## Vérification des deux modes (D-114)

### Projets Playwright

| Projet | Appareil | Serveur | Parcours |
| --- | --- | --- | --- |
| `chromium` | Desktop Chrome | web, TikTok désactivé (port 3100) | specs existants + `play-modes.spec.ts` |
| `mobile-pixel` | Pixel 7 (tactile) | idem | `play-modes.spec.ts` |
| `mobile-iphone` | iPhone 14 (tactile, rendu Chromium) | idem | `play-modes.spec.ts` |
| `tiktok` | Desktop Chrome | `TIKTOK_ENABLED=true TIKTOK_ADAPTER=fake` (port 3101) | `tiktok.spec.ts` |
| `tiktok-mobile-pixel` | Pixel 7 (tactile) | idem | `mobile-live.spec.ts` |
| `tiktok-mobile-iphone` | iPhone 14 (tactile, rendu Chromium) | idem | `mobile-live.spec.ts` |

`play-modes.spec.ts`, en fr/en/ar : solo CLASSIC jusqu'au classement final, salon privé (code, lien, prêt, question, article, question suivante), matchmaking public (duel CONTEST), et TikTok désactivé : aucun point d'entrée TikTok, tous les liens répondent, overlay/console expliquent au lieu de casser, `POST /api/tiktok/rooms` refusé. Aucune erreur console ni réponse 4xx/5xx de l'application.

`tiktok.spec.ts` : console streamer (jeton admin, n'importe quel live) → liens overlay/console → overlay 1920×1080 + console → 4 spectateurs `A`/`B`/`C`/`D` via le chat simulé (un bavardage ignoré) → révélation avec leurs pseudos → 20 questions passées depuis la console → classement final → fermeture ; console en en/ar (RTL, axe) ; jeton refusé.

`mobile-live.spec.ts` (Pixel 7 et iPhone 14, chat simulé, D-125) : `/?mode=mobile-live` → déverrouiller, connecter un live, axe, masquer/afficher les commandes, démarrer, réponses du chat dans les dernières réponses et le classement, voix, question suivante, fermer ; variante arabe (RTL, axe). Le jeu sans TikTok charge la même page (`health.spec.ts`) et affiche le formulaire d'accès, sans casser le jeu web.

L'adaptateur réel est testé sans réseau dans `tests/tiktok/connector.test.ts` : `tiktokSetup` câble `LiveTikTokAdapter` sur le live nommé par la room, avec un `tiktok-live-connector` simulé (options, conversion des messages, déconnexions).

Les deux serveurs de test tournent avec `RATE_LIMIT=off` : tous les navigateurs partagent `127.0.0.1` et les budgets par IP (D-118). CI : job `e2e` (`pnpm test:e2e:desktop`) et job `e2e-mobile` (`pnpm test:e2e:mobile`).

### Passe « production » locale

Serveur construit, `NODE_ENV=production`, origine `https://`, rate limiting actif :

```bash
pnpm build
openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/key.pem -out /tmp/cert.pem -days 2 \
  -subj "/CN=127.0.0.1" -addext "subjectAltName=IP:127.0.0.1"
export ADMIN_TOKEN=$(openssl rand -hex 32)
NODE_ENV=production TRUST_PROXY=true PORT=3200 PUBLIC_ORIGIN=https://127.0.0.1:3443 \
  DATABASE_PATH=/tmp/web.db TIKTOK_ENABLED=false node dist/server/index.js &
NODE_ENV=production TRUST_PROXY=true PORT=3201 PUBLIC_ORIGIN=https://127.0.0.1:3444 \
  DATABASE_PATH=/tmp/tiktok.db TIKTOK_ENABLED=true TIKTOK_ADAPTER=fake TIKTOK_USERNAME=encycla_demo \
  node dist/server/index.js &
node scripts/e2e/tls-proxy.mjs 3443 3200 /tmp/cert.pem /tmp/key.pem &
node scripts/e2e/tls-proxy.mjs 3444 3201 /tmp/cert.pem /tmp/key.pem &
E2E_BASE_URL=https://127.0.0.1:3443 E2E_TIKTOK_BASE_URL=https://127.0.0.1:3444 E2E_ADMIN_TOKEN=$ADMIN_TOKEN \
  pnpm exec playwright test --project=chromium --project=mobile-iphone --project=tiktok \
  tests/e2e/play-modes.spec.ts tests/e2e/tiktok.spec.ts
```

Résultat au 2026-11-18 : 23/24 parcours verts au premier passage (bureau, iPhone, TikTok) ; le 24e a atteint la limite de production de 100 requêtes/min/IP (`429`, tous les navigateurs partagent `127.0.0.1`) et passe à la relance une minute plus tard. C'est la protection attendue, pas un défaut. Le serveur refuse aussi de démarrer en production avec `TIKTOK_ENABLED=true` sans cookie (adaptateur réel) ou avec un `TIKTOK_ADAPTER` inconnu.

### Captures du README

`pnpm docs:screenshots` reconstruit l'application, lance deux serveurs dédiés (ports 3110/3111, base neuve) et capture les écrans réels dans `docs/screenshots/` ; une capture échoue si une image visible n'a pas chargé. Les images Commons passent par le proxy `/img` et restent dans `data/image-cache` pour les relances.

## Voix automatique (D-115)

- Unitaires (`tests/client/speech.test.tsx`, `speechSynthesis` simulé) : réglages par lieu et paramètres d'URL, choix de la voix par langue sans repli sur une autre langue, texte lu à chaque phase (question + A/B/C/D, repères 10 s / 5 s / 0 s, bonne réponse, article en option), noms scientifiques, annulation entre les manches, avis « aucune voix », autoplay bloqué puis débloqué, composants (bouton d'en-tête, panneau de réglages, proposition de l'accueil, état de l'overlay).
- E2E (`tests/e2e/voice.spec.ts`, et l'overlay dans `tiktok.spec.ts`) : les navigateurs sans tête n'ont aucune voix, donc `tests/e2e/fakeSpeech.ts` remplace `speechSynthesis` par un enregistreur avec des voix fr et en seulement. Vérifié : voix coupée par défaut pour un joueur, bouton d'en-tête et persistance, lecture de la question et des quatre lettres puis de la bonne réponse, avis sans voix arabe (rien lu dans une autre langue), réglages gardés après rechargement, voix activée par défaut sur l'overlay OBS.
- Non vérifiable en CI : le son réel. À tester à la main avant un live (checklist de docs/TIKTOK.md).

## Avec et sans TikTok

- Sans TikTok : `pnpm run test:e2e` (projets `chromium`, `mobile-pixel`, `mobile-iphone`) ; `pnpm check:no-tiktok` construit et lance le jeu sans le paquet optionnel, TikTok coupé puis chat simulé, et interroge `/api/health`, `/readyz`, `/metrics` (aussi en CI).
- Avec TikTok : projet `tiktok` (serveur `TIKTOK_ADAPTER=fake`) : console streamer, overlay OBS, contrôle, réponses A/B/C/D du chat, axe sur chaque écran. Projets `tiktok-mobile-pixel` et `tiktok-mobile-iphone` : live téléphone (`mobile-live.spec.ts`, axe, RTL). Un vrai live reste à tester à la main (voir `docs/TIKTOK.md`).
