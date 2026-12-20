# TikTok Live from a phone

[Français](../fr/tiktok-telephone.md) · [Index](../README.en.md)

How to run a live **from a phone only**, with no computer and no OBS (D-125). The hosted server reads chat through TikRelay (API key configured server-side); no TikTok cookie or password is entered on the phone. On the phone, you open a game page and share that screen in a TikTok live (in-app screen share).

**Whether you can start a live with screen share can depend on account eligibility**; we do not document TikTok’s conditions here.

Desktop modes remain available: [live with OBS](tiktok-obs.md), [streamer console](streamer-console.md). The web game without TikTok is unchanged ([player guide](player.md)).

## Step by step

1. On the phone, open the browser (Safari, Chrome…) and go to `https://<your-domain>/?mode=mobile-live`. You can add `&lang=fr`, `en` or `ar`. Keep the phone in **portrait**.
2. Paste the `ADMIN_TOKEN` and **Unlock**. The token stays in the page and is never stored. The TikRelay key is a server secret: never paste it into this page.
3. Enter the **`@` of the live** the server should follow (usually yours), choose CLASSIC or SUBJECT (category, difficulty), the question language, the time per question, then **Connect the live**.
4. Open the TikTok app, start a live with **screen share** if your account allows it, and share the browser screen where Encycla is open. Switch back to the Encycla page so viewers see the game.
5. **Start** the match. Viewers comment `A`, `B`, `C` or `D` as usual.
6. The large controls at the bottom can be **hidden** so the live mostly shows the game; **Show controls** brings them back.
7. The page keeps the screen awake while it stays in the foreground (`navigator.wakeLock`), and respects notches (`safe-area`). Automatic voice (browser text-to-speech) is **on by default**; turn it off or adjust it in the panel. If the phone has no voice for the question language, nothing is read in another language.

| Lobby on the phone | Question, controls hidden |
| --- | --- |
| ![Phone live lobby](../screenshots/mobile-fr-tiktok-live-lobby.png) | ![Phone live question](../screenshots/mobile-fr-tiktok-live-question.png) |

![Phone live in Arabic, right to left](../screenshots/mobile-ar-tiktok-live-question.png)

## What the screen shows

- The question image, options A–D, the timer.
- The TikTok viewers’ ranking and the **latest answers**.
- The `LIVE` / `CHAT OFFLINE` badge and the room code.
- French, English or Arabic (right-to-left layout).
- A 9:16 portrait frame, readable once the screen is recorded.

## Controls (touch)

Connect a TikTok `@`, start, pause / resume, next question (skip), mode and category at creation, voice on/off, close the room. With `TIKTOK_ADAPTER=fake`, an A/B/C/D simulator is also in the panel.

After a refresh, you must **Unlock** again (`ADMIN_TOKEN` is never stored). Room tokens may remain in the URL fragment (`#token=…`) so you can continue the session.

## Limits

- The browser must stay **visible** (in the foreground) for screen share and the wake lock to work.
- Only one TikTok room at a time.
- The connector is the same as in desktop mode (unofficial, optional, see [TIKTOK.md](../TIKTOK.md)).
- Voices are those installed on the phone.
