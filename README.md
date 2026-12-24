# SynDesk

[![SynDesk: teaser](docs/syndesk-intro.webp)](docs/syndesk-intro.mp4)

▶ [Full video with sound (57 s)](docs/syndesk-intro.mp4)

A desktop with glass panels: clock, weather, music, calendar, charts and an app bar. It takes its colours from the wallpaper. It finds the foreground of the picture by itself and tucks part of the clock behind it. A panel with search slides out from the left edge, and a bar with volume, Wi-Fi and power comes down from the top.

**Step-by-step guides:** [GUIDE.md](GUIDE.md) (by hand, no AI) and [AI-GUIDE.md](AI-GUIDE.md) (with an AI assistant).

![Summit](assets/looks/szczyt-en.jpg) ![City](assets/looks/miasto-en.jpg)

Eight ready-made looks: wallpaper, colours, fonts and layout picked together, one click in the setup wizard or in settings. Wallpaper sources and licences: [assets/walls/LICENCJE.md](assets/walls/LICENCJE.md).

## What works where

| | Windows 11 | Linux (X11) | macOS |
|---|---|---|---|
| Desktop, panels, widgets, search, shortcuts | yes | yes | code is there, untested |
| Music | yes | yes (MPRIS) | Spotify and Music |
| Listing and switching windows | yes | yes | apps, not single windows |
| Power | yes | yes (systemd) | yes |
| Other apps' notifications, lock screen, mouse pointer, hiding the taskbar | yes | no | no |

Features your system does not have are greyed out in settings, with the reason given. On Wayland SynDesk runs through XWayland and sees only X11 windows; nobody has tested that mode yet.

## Installation

**Windows 11:** [SynDesk-Setup-1.6.8.exe](https://github.com/GRKarol/syndesk/releases/download/v1.6.8/SynDesk-Setup-1.6.8.exe). The installer is not signed, so SmartScreen will warn you: "More info", then "Run anyway".
**Linux ARM64:** [SynDesk-1.6.8-arm64.AppImage](https://github.com/GRKarol/syndesk/releases/download/v1.6.8/SynDesk-1.6.8-arm64.AppImage)
**Linux x64:** [SynDesk-1.6.8-x86_64.AppImage](https://github.com/GRKarol/syndesk/releases/download/v1.6.8/SynDesk-1.6.8-x86_64.AppImage)
**macOS:** [SynDesk-1.6.8-arm64.dmg](https://github.com/GRKarol/syndesk/releases/download/v1.6.8/SynDesk-1.6.8-arm64.dmg) (Apple Silicon), [SynDesk-1.6.8-x64.dmg](https://github.com/GRKarol/syndesk/releases/download/v1.6.8/SynDesk-1.6.8-x64.dmg) (Intel). Not tested on a real Mac yet; .zip files are in [release 1.6.8](https://github.com/GRKarol/syndesk/releases/tag/v1.6.8).
- Linux: `chmod +x SynDesk-*.AppImage` and run it. Without FUSE: `APPIMAGE_EXTRACT_AND_RUN=1 ./SynDesk-….AppImage`.
- macOS 13+: the package has no Apple signature, so the first time open it through Settings > Privacy & Security.

From source (Node 22): `npm ci`, then `npm start`.

## Keyboard shortcuts

| | |
|---|---|
| Ctrl+Shift+F9 | side panel |
| Ctrl+Shift+F7 | top bar |
| Ctrl+Shift+F10 | settings |
| Ctrl+Shift+F1 | cheat sheet with all shortcuts |

The power buttons shut down the **computer**, after you confirm. SynDesk itself is turned off in settings, from the tray icon, from the panel (`quit syndesk`) or with the `--quit` parameter. If the Windows taskbar does not come back, run `Przywroc Windows.bat`.

## Let AI arrange your desktop

A ready prompt and a description for the assistant are in [AI-GUIDE.md](AI-GUIDE.md) and `skill/syndesk-pulpit/SKILL.md`. The assistant only writes `apply.json`; SynDesk checks every field and backs up your settings before changing anything.

## Wallpaper foreground

`depth.js` briefly opens a hidden lowest-priority window in which a small model (Depth Anything V2 Small, 27 MB, Apache 2.0) estimates the depth of the picture. `depthmap.js` turns it into up to four masks, and the desktop picks the one with which the time stays readable. The result is kept in the data folder, under `depth`. Masks for the bundled wallpapers ship in `assets/masks`. Licences: [assets/walls/LICENCJE.md](assets/walls/LICENCJE.md).

## Startup on Windows

`bin/SynDeskBoot.exe` (source in `native/boot.c`, build: `native/build.sh`) starts from Task Scheduler at login, immediately puts up a curtain with your wallpaper, hides the taskbar and launches SynDesk. It also makes sure the taskbar and icons come back if SynDesk crashes. The file is not signed. If it is missing or your antivirus blocks it, SynDesk uses the older `.ps1` scripts.

Timings: `boot.log` (ms since login) and `start.log` (one line per launch with each stage) in the data folder.

## SynDesk instead of Explorer (experimental)

Settings > System. Off by default. When on, Windows starts SynDesk instead of Explorer after login, for this one account. There are two variants:

- **Explorer in the background** (default): SynDesk covers the screen from the first moment and Explorer starts underneath. Notifications, tray icons and the Start menu work.
- **without Explorer**: lighter, but with no taskbar, no Start menu and some Store apps missing.

- One registry value of the account changes (`HKCU\…\Winlogon`, `Shell`). System files stay untouched.
- Go back any time: **Ctrl+Alt+Shift+E**. Explorer returns and the variant turns itself off.
- Explorer also comes back by itself if SynDesk does not start within 45 s, crashes twice or you turn it off.
- Last resort: Ctrl+Alt+Del > Task Manager > Run new task > `Przywroc Windows.bat`.
- In the variant without Explorer, Windows autostart programs may not run.

**This has not been run on real Windows yet.** Try it first on a virtual machine or a separate account. An antivirus may flag the registry value, because malware uses the same spot.

## Privacy

No account, no telemetry, no ads. The only network traffic is:

- weather: open-meteo.com, and if you do not enter a city, also ipwho.is (approximate location from your IP address),
- update check: api.github.com, the latest release of GRKarol/syndesk, on start and once a day (can be turned off in Settings; nothing about you is sent and nothing is downloaded),
- prices: Yahoo Finance and CoinGecko,
- cover art, when the player does not provide it: title and artist go to the iTunes search.

Notification text stays in memory and is never written to files. Settings live in the data folder: `%APPDATA%\SynDesk`, `~/.config/SynDesk` or `~/Library/Application Support/SynDesk`.

## For developers

```text
npm test                      logic tests (on Windows also the PowerShell scripts, on mocks)
npm run smoke                 runs the app on an empty data folder and checks the windows
npm run dist:win              installer (on Windows)
npm run dist:linux            AppImage
npm run dist:mac              dmg and zip (macOS only)
```

`SYNDESK_POWER_DRY=1` turns power actions into a log entry only; `npm run smoke` always sets it. `SYNDESK_DATA=folder` runs a test copy with separate settings.

`.github/workflows/build.yml` builds and checks Windows x64, Linux x64 and macOS arm64 and x64. It is started by hand or by a `v*` tag, because in a private repo a Windows minute counts double and a macOS minute ten times.

`SYNDESK_SAVER="ac=1,pct=40,dc=30"` plugs in a mock of the energy saver (`saver.js`). `assoc.js` checks that Windows has a program for a file before we open it.

System code: `main.js` and the `.ps1` files (Windows), `plat-linux.js` + `x11.js`, `plat-mac.js`. `plat.js` says what is available where.
