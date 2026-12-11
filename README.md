# Insta Video Controls — Browser Extension

Adds play / pause, seek bar, time, mute / volume, playback speed (1×, 1.25×, 1.5×, 2×, 0.5×) and fullscreen controls to Instagram Reels and feed videos on instagram.com.

Instagram itself doesn't let uploaders add these controls. This extension injects them in *your* browser only — it doesn't change the Reel for anyone else.

## How it works

- `manifest.json` — Manifest V3, runs only on `https://www.instagram.com/*`
- `content.js` — finds every `<video>`, attaches a control bar to its parent, re-scans with a MutationObserver + interval because Instagram swaps Reels without reloading
- `content.css` — bottom gradient bar, shows on hover (or when paused)
- `popup.html` / `popup.js` — on/off toggle, saved in `chrome.storage.sync`

## Install (Chrome / Edge / Brave, desktop)

1. Unzip this folder.
2. Go to `chrome://extensions` (Edge: `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick this folder.
5. Open `instagram.com`, open a Reel, hover over the video — the bar appears at the bottom.

To update after editing code: click **Reload** on the extension card in `chrome://extensions`, then refresh Instagram.

## Limits

- Desktop Chrome / Edge / Brave only. Chrome on Android does not support extensions — use Kiwi Browser or Firefox Android if you want it on mobile.
- Does not work inside the Instagram mobile app, only instagram.com in a desktop browser.
- Instagram changes its layout sometimes. If the bar stops appearing, reload the extension and refresh the page. If it still fails, the video element / parent structure likely changed and `content.js` needs updating.
- To publish on the Chrome Web Store you need a $5 developer account and a store listing; Load unpacked is enough for personal use.

## v1.1.0 — keyboard shortcuts + auto-unmute

- **Keyboard shortcuts** (work on the Reel/video currently on screen, not while typing in a comment or search box): `Space`/`K` play-pause, `J`/`L` back/forward 10s, `←`/`→` ±5s, `↑`/`↓` volume, `M` mute, `F` fullscreen.
- **Auto-unmute** (off by default): tick it in the extension popup and new Reels unmute themselves when they load, instead of starting muted.
