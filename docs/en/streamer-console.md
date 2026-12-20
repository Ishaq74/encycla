# Streamer console and control console

[Français](../fr/console-streamer.md) · [Index](../README.en.md)

Reference for the screens reserved for a TikTok live operator. For the run of a live, see [from a PC with OBS](tiktok-obs.md) or [from a phone](tiktok-phone.md).

All of these pages are **protected**. The streamer console and the phone live require the `ADMIN_TOKEN` (pasted into the page, **never stored**). The overlay and the control console open with room-specific tokens in the URL **fragment** (`#token=…`, D-76): they never reach the HTTP server or its logs, and they are revoked when the room is closed.

## Routes

| URL | Role |
| --- | --- |
| `/?mode=admin` | Streamer console: unlock, create or close the room, copy links, chat simulator. |
| `/?mode=overlay&room=CODE#token=…` | OBS overlay, read-only. |
| `/?mode=control&room=CODE#token=…` | Control console: start, pause, skip, manual answer, close. |
| `/?mode=mobile-live` | Single phone page: game + controls (D-125). |

Only one TikTok room at a time. `CONTEST` is not offered to TikTok viewers.

## Streamer console (`/?mode=admin`)

1. **Administrator token**: the value of `ADMIN_TOKEN`. A rejected token shows an error; the token is never written to `localStorage` or `sessionStorage`.
2. **Live status**: connected or not, `@` being followed, “Simulated chat (demo)” badge if `TIKTOK_ADAPTER=fake`. On a drop: resume state, failure count, whether the live looks offline, last error **redacted** (no cookie, key or raw URL).
3. **TikTok live to follow**: `@` of 2 to 24 characters (`A–Z`, `a–z`, `0–9`, `.`, `_`). Empty = the default `TIKTOK_USERNAME` live.
4. **Mode**: CLASSIC or SUBJECT (category, difficulty), question language, time per question (10, 15, 20, 25 or 30 s).
5. **Create the room**: the server reconnects to the requested `@` if it differs from the live already followed. The room is created immediately; the overlay may show “Reconnecting chat…” until the connection lands.
6. Overlay and control **links**, to copy or open. If the room was created elsewhere, the links are not shown again: you can only **close** it.
7. **Chat simulator** (`fake` adapter only): display name + A/B/C/D buttons.
8. **Automatic voice**: settings panel (voice, rate, volume, test).

![Streamer console](../screenshots/desktop-fr-tiktok-admin.png)

Matching API (bearer `ADMIN_TOKEN`):

- `GET /api/admin/tiktok` — status.
- `POST /api/tiktok/rooms` — creation (body: mode, category, difficulty, language, `timerMs`, optional `liveUsername`).
- `POST /api/admin/rooms/:code/close` — close.
- `POST /api/admin/tiktok/chat` — inject a comment, only with the `fake` adapter.

## Overlay (`/?mode=overlay`)

Read-only: logo, room code, pause or reconnect badge, question and image, options A–D, timer, top 10, reveal, article, final ranking. No game buttons. Voice URL parameters: see [tiktok-obs.md](tiktok-obs.md).

## Control console (`/?mode=control`)

- **Start** (from the lobby, if chat is connected).
- **Pause** / **Resume**. If the connector drops, the room pauses; resume is manual.
- **Skip** a question (players without an answer time out) or an article.
- **Close** the room (confirmation).
- **Manual answer**: search for a viewer and play `A`–`D` on their behalf.
- Action log, automatic voice.

![Control console](../screenshots/desktop-fr-tiktok-control.png)

## Phone page (`/?mode=mobile-live`)

A single page combines the game display and touch controls. See [TikTok Live from a phone](tiktok-phone.md).

## Viewers

The first valid `A`–`D` comment during `QUESTION` creates the viewer (`provider='tiktok'`) and counts as their answer. Duplicates, eliminated viewers, late answers and ambiguous comments: ignored. Capacity 100. A TikTok question always runs until its timer ends.
