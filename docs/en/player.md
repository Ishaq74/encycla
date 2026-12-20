# Player guide

[Français](../fr/joueur.md) · [Index](../README.en.md)

Encycla is a real-time visual quiz: a Wikimedia Commons photo, four answers, then the matching Wikipedia article. This guide covers the **web** game, on desktop and on a phone, **without TikTok**. TikTok Live has its own guides ([from a PC with OBS](tiktok-obs.md), [from a phone](tiktok-phone.md)).

## Open the game

1. Open the server address (for example `https://<domain>/`).
2. Choose the interface language at the top right: Français, English or العربية. The choice is remembered (`localStorage`, key `encycla.lang.v1`) and written in the URL (`?lang=ar`, which takes precedence). The browser language is not used.
3. Enter a **display name** (2 to 24 characters). No account, no e-mail: an anonymous session is created.

![Home on desktop](../screenshots/desktop-fr-home.png)

## How to play

### Solo

On the home screen, **Solo CLASSIC** or **Solo SUBJECT**. You play alone. The match ends when the three lives are lost or after the last level. Solo matches **are not ranked** on the global leaderboard.

### Private room

**Create a private room** gives a 6-character code and a link `/?mode=join&code=…`. Guests join the room (2 to 8 players), each marks ready, the host starts the match. The host can skip an article for everyone.

![Private room lobby](../screenshots/desktop-fr-lobby.png)

### Join with a code

**Join with a code**, or open the `/?mode=join&code=…` link sent by the host.

### Play online (matchmaking)

**Play online** puts you in a queue. Players are grouped by mode, category and difficulty. For **CONTEST**, language is not a matching criterion: French, English and Arabic players can duel together, each seeing the same match in their own language. **CONTEST** starts at 2 players; **CLASSIC** and **SUBJECT** remain grouped by language, aim for 4 players and offer a “small room” vote (2 to 3 players) after 2 minutes.

![Looking for players](../screenshots/desktop-fr-matchmaking.png)

## Modes, categories and difficulty

| | CLASSIC | SUBJECT | CONTEST |
| --- | --- | --- | --- |
| Levels | 10 | 1 | 1 |
| Questions | 20 per level | 20 | 10 |
| Players | 1 to 8 | 1 to 8 | exactly 2 |
| Categories | all | one, chosen | all |
| Lives | 3 (refilled each level in solo) | 3 | none |
| Difficulty | progressive (Novice → Adventurer → Wizard) | chosen | Adventurer |

Before starting, you set the mode, the **question language**, and for SUBJECT the category and difficulty.

![Match setup](../screenshots/desktop-fr-setup.png)

A category is offered in SUBJECT only if it has **at least 100 questions** in the chosen language. The current 23 categories all clear that threshold in French, English and Arabic. If a category shows “Coming soon”, it does not yet have enough questions in that language (see the [content guide](content.md)).

## A question’s flow

1. **Answer**: click, tap, or type `A`–`D` / `1`–`4`. The timer is the **server** clock. Once locked, the answer cannot be changed.
2. **Reveal**: the correct answer, your points, your lives.
3. **Article**: Wikipedia summary, photo credit, link to the article. “Continue” when you are ready (the next step starts automatically otherwise).
4. **Results**: podium and match ranking; **Leaderboard** opens the global ranking (`/?mode=leaderboard`).

| Question | Reveal | Article |
| --- | --- | --- |
| ![A question](../screenshots/desktop-fr-question.png) | ![Reveal](../screenshots/desktop-fr-reveal.png) | ![Article](../screenshots/desktop-fr-article.png) |

| Duel results | Global leaderboard |
| --- | --- |
| ![Duel results](../screenshots/desktop-fr-duel-results.png) | ![Leaderboard](../screenshots/desktop-fr-leaderboard.png) |

**Score** (CLASSIC and SUBJECT): `points = base + speed + streak` if the answer is correct, where `base = 100 × difficulty (1; 1.25; 1.5) × level`, `speed` is 50 until 3 s then falls to 0 at 13 s, and `streak = min(streak, 10) × 20`. A miss or a timeout costs a life. **CONTEST**: 1,000 points per correct answer, +200 to the fastest when both are correct. Details: [SPECIFICATION.md §7](../SPECIFICATION.md).

## Desktop, mobile and PWA

On **desktop**, shortcuts are: `A`–`D` or `1`–`4` to answer, `M` to mute sound (and voice), `Escape` to leave the room.

On a **phone**, everything is played by touch; no horizontal scrolling is required to play.

| Home | Question | Article | Results |
| --- | --- | --- | --- |
| ![Mobile home](../screenshots/mobile-fr-home.png) | ![Mobile question](../screenshots/mobile-fr-question.png) | ![Mobile article](../screenshots/mobile-fr-article.png) | ![Mobile results](../screenshots/mobile-fr-results.png) |

The app exposes a **manifest** (`/manifest.webmanifest`) and icons, including a *maskable* icon. You can add the site to your phone’s home screen. **There is no service worker**: the game is not available offline.

## Languages and right-to-left layout

- **French** by default, **English** (`en`) and **Arabic** (`ar`, right to left).
- Solo and standard rooms use the selected question language. In **CONTEST (duel)**, each player receives questions, answers, explanations and articles in their own selected language. Public and private duels can mix French, English and Arabic players; the server keeps the same question, answer order and score for everyone.
- Translations: the Wikipedia article title or Wikidata label in that language; otherwise the scientific name (living things); otherwise the original name; otherwise the question is not offered in that language. **Never a French fallback.** Current bank: 3,329 questions in total, of which 3,320 are playable in English and 3,264 in Arabic.

| Arabic, desktop | Arabic, mobile |
| --- | --- |
| ![Arabic home](../screenshots/desktop-ar-home.png) | ![Arabic question on a phone](../screenshots/mobile-ar-question.png) |

## Accessibility and automatic voice

**Screen-reader** announcements (`aria-live`) stay on even if voice is muted.

**Automatic voice** (the browser’s `speechSynthesis`) reads the question, the four answers with their letter, “10 seconds”, “5 seconds”, then the correct answer, in the question language. It is **off by default** for players. The home screen offers it once. The header “voice” button (next to sound) turns it on or off. “Voice settings” lets you pick the voice, rate, volume and whether to read the start of the article (settings kept in the browser). These are the voices on your device; there is no paid service. If there is no voice for the question language (for example no Arabic voice), a notice is shown and **nothing is read in another language**. With a screen reader, leave voice off.

## Reconnection

If you reload the page during a match, you return to it (session reconnection). After the end, “Back to home” takes you out of the finished room. If the server restarts, web rooms less than 10 minutes old may be restored; details are in the [hosting guide](hosting.md).

If something goes wrong: [Troubleshooting and FAQ](troubleshooting.md).
