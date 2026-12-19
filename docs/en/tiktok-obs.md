# TikTok Live from a PC, with OBS

[Français](../fr/tiktok-obs.md) · [Index](../README.en.md)

This guide covers a live **from a computer**, with an overlay in OBS and a game console. For a live **from a phone only**, with no PC and no OBS, see [TikTok Live from a phone](tiktok-phone.md). The [streamer console reference](streamer-console.md) describes every field on `/?mode=admin`.

Server prerequisites: `TIKTOK_ENABLED=true` and an `ADMIN_TOKEN` (see [Configuration](configuration.md)). For a real live, the optional `tiktok-live-connector` package and a session cookie from a **dedicated TikTok account** ([TIKTOK.md](../TIKTOK.md), [LICENSES.md](../LICENSES.md) §3).

## 1. Create the room

1. Open `https://<your-domain>/?mode=admin`.
2. Paste the `ADMIN_TOKEN` into “Administrator token”, then **Unlock**. The token stays in the page and is never stored.
3. Check **live status**: `LIVE` (chat connected) or `CHAT OFFLINE`, and which live is being followed.
4. Enter the **`@` of the live** to follow (any live currently on; empty = the default `TIKTOK_USERNAME` live).
5. Choose **CLASSIC** or **SUBJECT** (category, difficulty), the **question language** and the **time per question** (10 to 30 s).
6. **Create the room**: the console shows the code, the **overlay link** and the **control-console link**, with “Copy” and “Open”.

![Streamer console](../screenshots/desktop-fr-tiktok-admin.png)

## 2. Put the overlay in OBS

1. OBS → **Sources** → `+` → **Browser**.
2. Paste the overlay link (`/?mode=overlay&room=CODE#token=…`). The token is in the `#` fragment: it is never sent to the HTTP server or written in its logs.
3. Width × height: **1080 × 1920** for a vertical live, **1920 × 1080** for a horizontal live.
4. Check “Refresh browser when scene becomes active” and **“Control audio via OBS”** (voice then appears in the OBS mixer).
5. The overlay has no controls: it shows the question, the timer, the top 10, the answer and the article.

![Overlay during a question](../screenshots/desktop-fr-tiktok-overlay-question.png)

![Overlay during the reveal](../screenshots/desktop-fr-tiktok-overlay-reveal.png)

## 3. Automatic voice and audio capture

Voice (browser text-to-speech, D-115) is **on by default** on the overlay (the link contains `&voice=1`) and on the console. It reads the question, A/B/C/D, remaining time and the correct answer, in the question language.

**Option A, voice from the overlay in OBS.** In the Browser source properties, check **“Control audio via OBS”**. Known limitation: OBS’s Browser source (CEF) often exposes **no voices** (`speechSynthesis.getVoices()` is empty). In that case the overlay stays silent, with no on-screen warning during the match.

**Option B (reliable), voice from the console.** Open the control-console link in Chrome or Edge, set voice under “Automatic voice”, then add an OBS **“Application Audio Capture”** source (Windows 10 2004+, OBS 28+) on that browser, or let OBS capture desktop audio. Add `&voice=0` to the overlay URL if OBS also finds a voice there, so you do not hear it twice.

Overlay URL settings (never stored on the server): `voice=0|1`, `rate=0.5` to `2`, `volume=0` to `1`, `article=1` (also read the first sentence of the article). If there is no voice for the question language, nothing is read in another language. If the browser requires a click before speaking, an “Enable voice” button appears (in OBS: right-click the source → **Interact**).

The headless browser that took this repository’s screenshots has no voices: the console there shows “This browser has no speech-synthesis voices”.

Details: [TIKTOK.md — Automatic voice and OBS](../TIKTOK.md).

## 4. Drive the match with the control console

Open the control-console link (`/?mode=control&room=CODE#token=…`) on a phone or a second screen:

- **Start**, **Pause** / **Resume**, **Skip** (question or article), **Close**;
- **Manual answer**: search for a viewer and answer `A`–`D` on their behalf (if chat missed a message);
- `LIVE` / `CHAT OFFLINE` badge: if chat drops, the room pauses at the next safe moment; you resume by hand;
- **Automatic voice** panel.

![TikTok control console](../screenshots/desktop-fr-tiktok-control.png)

## 5. What viewers do

- Comment **`A`**, **`B`**, **`C`** or **`D`** (lowercase accepted; a leading `@mention` is ignored). The first valid comment registers the viewer and counts as their answer; later ones on the same question are ignored.
- Links, ambiguous comments and late answers are ignored quietly. Beyond 100 viewers, new ones are ignored.
- Viewers appear under their (sanitized) TikTok display name in the top 10 and the final ranking.

## 6. Rehearse without a live

With `TIKTOK_ADAPTER=fake`, the streamer console shows “Simulated chat (demo)” and a **simulator** (display name + A/B/C/D buttons). Useful to rehearse the OBS layout. Do not use it for a real live.

## 7. End the live

**Close the room** (streamer console or control console) revokes the overlay/control links and frees the slot: **only one TikTok room at a time**.

Connector robustness, a manual checklist and how to enable the optional package: [docs/TIKTOK.md](../TIKTOK.md).
