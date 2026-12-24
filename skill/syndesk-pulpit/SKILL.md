---
name: syndesk-pulpit
description: Arranges the SynDesk desktop through an apply.json file (widgets, wallpaper, glass colours, shortcuts, markets). Use when someone asks to set up, change or design their SynDesk desktop.
---

# Arranging the SynDesk desktop

Every second SynDesk checks whether `apply.json` is in its data folder. If it is, SynDesk backs up the settings, checks every field, applies what is valid, deletes the file and writes `apply-result.json`.

Data folder:
- Windows: `%APPDATA%\SynDesk`
- Linux: `~/.config/SynDesk`
- macOS: `~/Library/Application Support/SynDesk`

## Order of work
1. Write `{}` to `apply.json`, wait 3 seconds, read `apply-result.json`. `info` holds the screen resolution, the app list, wallpapers, allowed widgets with options and the current layout. No file after 10 s = SynDesk is not running; say so and stop.
2. Ask at most three questions: what the computer is for, what should be visible right away, calm or colourful. If the person already said it, do not ask.
3. Write the whole layout in one file. Write `apply.tmp` first, then rename it to `apply.json`.
4. Read `apply-result.json`. Fix what is in `problems` and send again.
5. Say in two sentences what changed. To undo: Settings, the backups section, entry "Before apply.json".

## Fields
All are optional. An omitted field stays unchanged, but `layout` and `shortcuts` replace the whole list.

| Field | Value |
|---|---|
| `preset` | a name from `info.presets`. Ready-made looks (below) also set wallpaper, colours and fonts, the others only the layout |
| `layout` | list of widgets, at most 24 |
| `wallpaper` | full path to an image on this computer |
| `dim` | wallpaper dimming 0–0.8 |
| `blur` | wallpaper blur 0–30 |
| `position` | `left`, `center`, `right` |
| `lang` | `pl`, `en` |
| `city` | city for the weather, empty = detect |
| `ui.glass` | `alpha` 0–120, `blur` 0–30, `sheen` 0–150, `lens` 0–150, `sat` 80–260 |
| `ui.accent` | `{"mode":"wall"}` or `{"mode":"fixed","color":"#8ab4ff"}` |
| `ui.text` | `auto`, `light`, `dark` |
| `ui.font` | font of panels and widgets: `system`, `outfit`, `manrope`, `barlow`, `jetbrains` |
| `ui.cover` | colour from the track cover: `tone`, `full`, `off` |
| `anim.panel`, `anim.top` | `delay` 0–1000, `close` 0–3000, `dur` 80–700, `type` |
| `shortcuts` | list of `{"name":"…","steps":"…"}` |
| `markets` | e.g. `["btc","^spx","usdpln","y:CDR.WA"]` |
| `keys` | e.g. `{"panel":"Ctrl+Shift+F9"}` |
| `note` | text of the Note widget, up to 600 characters |
| `h12`, `tempF`, `weekSun`, `edgeOpen` | `true` / `false` |
| `depthAuto` | `true` / `false`, clock behind the wallpaper foreground |
| `perf` | `auto`, `full`, `light` (light mode for a slower computer) |

Widget: `{"type":"clock","x":5,"y":9,"s":1,"o":{"style":"minimal"}}`. `x` and `y` are the top left corner in percent of the screen, `s` is the scale 0.4–3. The layout is saved for the current screen (`info.screen`) and scales by itself on another one. SynDesk shrinks or moves apart widgets that overlap.

Sizes at `s` = 1 on a 1920×1080 screen, in pixels: clock 470×310 (minimal 470×205, stack 470×345, mono 470×80, pill 420×120, giant 780×350, word 900×235, wide 1240×210, date 700×285), weather 190×105, wave 445×76, music 380×136, dock 780×130 (grid up to 780×330), perf 260×108, market 300×166, shortcuts 490×100, cal 252×244, world 150×80, note 250×100, claude 165×38. `dock`, `music`, `wave`, `shortcuts`, `note` and `claude` can appear only once.

Clock options in `o`: `style` (Minimal: `minimal`, `split`, `vert`, `text`, `mono`, `word`, `wide`, `hand`; Big and bold: `giant`, `skew`, `line`, `over`, `post`, `echo`; Colour shapes: `stack`, `tower`, `petal`, `tiles`; Glass and lock screen: `lock`, `ice`, `pill`; Retro: `flip`, `seg`, `dots`, `tube`; Dials: `dial`, `geo`, `pilot`, `orbit`, `roman`; With date and weather: `date`, `week`, `arc`, `tick`, `day`), `font` (`Bahnschrift`, `Segoe`, `Mono`, `Serif`, `Black`, `Outfit`, `Manrope`, `Rubik`, `Barlow`, `Fraunces`, `Cormorant`, `JetBrains`, `Unbounded`, `Caveat`), `w` (weight 200 to 900 in steps of 100), `color` (`white`, the default, `cream`, `acc` or `#rrggbb`), `c2` (second colour `#rrggbb`), `grad` (gradient), `op` (opacity 20 to 100), `lay` (`row`, `stack`), `wx` (weather in the clock), `al` (`left`, `center`, `right`), `date`, `sec`, `day`, `depth`. SynDesk detects the foreground of each wallpaper and hides the clock behind it if the clock sits at the edge of a mountain, tree or building and the time stays readable. `depth: false` turns this off for one clock, and the global `depthAuto: false` turns it off for all, even with `depth: true`. The `giant` style looks best covered from below by about a fifth. It does not work for `pill` and `tick`. Weather accepts `al`: `left` or `right`, and `city` (its own city, so several weather widgets can show different places). Every widget accepts `bg`: `glass`, `clear`, `dark`.

Shortcut steps, one per line: `url https://…`, `app Program name`, `open path`, `wait 2`. Take program names from `info.apps`.

## Ready-made looks
If the person has no vision of their own, start with one of these (`{"preset":"szczyt"}`) and adjust the rest.

| Name | How it looks |
|---|---|
| `szczyt` | giant clock behind a snowy ridge, warm cream |
| `zorza` | aurora over a fjord, thin clock |
| `swit` | mist and rocks at dawn, weekday in a serif font |
| `wydmy` | dark sand, centred lettering |
| `zima` | bright, sparse, dark text |
| `kosmos` | nebula, console clock, system load and chart |
| `miasto` | skyscrapers at night, clock between them |
| `mgla` | golden mist, large date and calendar |

## A layout that looks good
- Work out the rectangles and check that nothing overlaps and nothing leaves the screen. Keep a 3% margin.
- 3 to 7 widgets. Leave the middle of the screen empty if the wallpaper has its main subject there.
- Align to shared edges: the same `x` in a column, the same `y` in a row.
- Bright wallpaper: `dim` 0.3 and up. Dark: 0.1–0.25.

## What not to do
- Do not edit `config.json`. The running program will overwrite it.
- Do not write `cmd` steps. SynDesk rejects them; only the person adds system commands, in the panel.
- Autostart, hiding the Windows taskbar and replacing Explorer are changed only by the person, in settings.
- Read files on the computer only when the person asks. Download wallpapers from the internet only after they agree.
