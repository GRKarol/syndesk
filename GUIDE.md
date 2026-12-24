# SynDesk step by step

This guide is for setting everything up yourself. If you would rather hand it to an AI assistant, open `AI-GUIDE.md`.

SynDesk puts a wallpaper with a clock, weather, music and an app bar on your desktop. A panel with search slides out from the left edge of the screen, and a bar with volume, Wi-Fi and power comes down from the top. It leaves system files alone and you can turn it off with one button.

State as of version 1.6.1: Windows 11 is the main system, Linux works under X11, and the macOS version had not yet been run on a real Mac.

## 1. Installation

Pick your system. If you have the source folder and no ready package, go to "Running from source".

### Windows 11

1. Run `SynDesk-Setup-1.6.1.exe`.
2. The installer is not signed, so Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**. Do this only if the file comes from a source you trust.
3. The installer asks no questions and needs no administrator rights. SynDesk opens by itself after a moment.

Later you can start it from the Start menu by typing `SynDesk`.

### Linux

1. Open a terminal in the folder with the downloaded file.
2. Make the file executable: `chmod +x SynDesk-1.6.1-*.AppImage`
3. Run it: `./SynDesk-1.6.1-x86_64.AppImage` (on an ARM processor the file name has `arm64`).
4. If you see a FUSE error, run it like this: `APPIMAGE_EXTRACT_AND_RUN=1 ./SynDesk-1.6.1-x86_64.AppImage`

Keep the file in a permanent place, for example `~/Applications`. Autostart remembers its path, so after moving it you need to turn autostart off and on again.

In a Wayland session SynDesk runs through XWayland and sees only some of the windows. If something misbehaves, pick the "Xorg" or "X11" session on the login screen.

### macOS 13 or newer

1. Open the `.dmg` file and drag SynDesk to the Applications folder. With the `.zip` file, unpack it first, then move the app to Applications.
2. The app has no Apple signature, so the first launch is blocked. Open SynDesk, close the message, go to **System Settings > Privacy & Security**, scroll down and click **Open Anyway**.
3. If the system says the app is damaged, open Terminal and type these in order:

   ```text
   xattr -cr /Applications/SynDesk.app
   codesign --force --deep -s - /Applications/SynDesk.app
   ```

   The first command removes the "downloaded from the internet" mark, the second signs the app locally on this computer. Use them only on a copy from a source you trust.
4. The system will ask for access to the Desktop, Documents and Downloads folders (file search) and for control of Spotify, Music and System Events (music and power). You can say no; only that feature will stop working.

### Running from source

You need Node.js 22 or newer from nodejs.org. In a terminal, inside the SynDesk folder:

```text
npm ci
npm start
```

To build your own installer use `npm run dist:win`, `npm run dist:linux` or `npm run dist:mac`, each on its own system. The result lands in the `dist` folder. On Windows you can double-click `build-installer.bat` instead.

## 2. First launch

A setup wizard opens.

1. **Pick your desktop.** The ready-made looks are at the top. Click one and the wallpaper, colours, fonts and layout change at once. Below are layouts that keep your current wallpaper, and a list of wallpapers. SynDesk starts in English; you can switch the language in the top right corner.
2. **How it should work.** Choose whether panels open when the mouse touches an edge, whether notifications show at the top of the screen and whether SynDesk starts with the system. On Windows there are also two switches that hide the taskbar and desktop icons. Both are on at first. If you want to keep the Windows taskbar, turn them off now.
3. **Quick access.** Choose which folders appear in the left panel and add your own.
4. **Done.** A list of keyboard shortcuts. Click **Start**.

**Skip** ends the wizard right away with the settings shown. You can open it again in settings: **System > First-run setup**.

## 3. Everyday use

| What you want to do | How |
|---|---|
| Open the side panel | move the mouse to the left edge of the screen, or Ctrl+Shift+F9 |
| Find an app or file | open the side panel and type, Enter opens it |
| Open the top bar | move the mouse to the middle of the top edge, or Ctrl+Shift+F7 |
| Switch to the next wallpaper | Ctrl+Shift+F8 |
| Open settings | Ctrl+Shift+F10 |
| Hide or show the SynDesk desktop | Ctrl+Shift+F11 |
| See all shortcuts | Ctrl+Shift+F1 |

Esc closes the panel, the bar and the cheat sheet. On laptops the F keys often work only together with Fn, on a Mac almost always. You can change every shortcut in settings, under **Keyboard shortcuts**.

The power button in the panel and on the bar shuts down the **whole computer**. It asks first.

## 4. Making it yours

### Looks

Open settings. The first section, **Looks and layouts**, has two parts:

- **Ready-made looks** change everything at once: wallpaper, colours, fonts and layout. On Windows some of them also change the mouse pointer.
- **Layouts and your presets** change widget placement and glass, and keep the wallpaper.

Add your own wallpaper in the **Wallpaper** section with **Add images…**. Colours adapt to a new wallpaper by themselves. If you want a fixed colour, go to **Glass and theme** and set **Theme colour** to **Custom**. The same section has glass transparency, blur, text colour and font.

### Widgets

1. Right-click an empty spot on the desktop and choose **Edit desktop**.
2. A bar with widgets appears at the top. Click a name to add a widget.
3. Drag the widget where you want it. When you hover over it, buttons appear: minus and plus change the size, the gear opens options, the cross removes it.
4. The clock has 35 styles, from thin digits through dials and flip clocks to a ticket with weather. Click the gear on the clock while editing the desktop, or open settings, section **Clock**. The preview shows every style on your wallpaper, and one click sets it.
   - Under the gallery you get: font (14), weight, size, colour, second colour, gradient, opacity, digits side by side or stacked, alignment, seconds, date, weekday and weather. You only see the ones the style supports.
   - When you change the style, colour, seconds and date stay. Font, weight and layout go back to the new style's defaults.
   - Got several clocks? In settings you choose which one you are changing.
5. Click **Done**.

**Fit to wallpaper** places the widgets for you in the calm areas of the picture.

### A different screen or resolution
The layout shrinks and grows with the screen, and widgets do not overlap. SynDesk remembers which screen the layout was made on, so when you return to the larger screen everything goes back to its place. A widget dropped on top of another moves to the nearest free spot.

### Clock behind the foreground

SynDesk finds a mountain, tree, building, animal or person in the wallpaper and hides part of the clock behind it. This works on your own photos too. A new wallpaper is processed once, in the background, in a few to a dozen or so seconds. The picture never leaves your computer.

- You only see the effect when the clock sits at the edge of such a shape. To avoid hunting for the spot yourself, open settings, section **System**, and in the row **Clock behind the wallpaper foreground** click **Place the clock**.
- If the wallpaper has no clear foreground, or the time would be hard to read, the clock stays in front.
- The switch in the same row turns the effect on and off for all clocks. For a single clock, change it in its options (**Edit desktop**, gear).
- The "Glass" style always stays in front.

### A slower computer

In settings, section **System**, there is a **Performance** row. **Auto** turns on the light mode on weaker hardware. **Light** means fewer shadows and animations and less memory, but the side panel opens a bit slower the first time.

### Shortcuts

In the side panel, next to the **Shortcuts** heading, click **+ add**. Type a name and under it the steps, one per line, for example:

```text
app Spotify
url https://example.com
```

A bare web address without the word `url` works too.

### Weather and location

In settings, section **Layout and language**, type your city. An empty field means an approximate location based on your internet address.

### Your own set and undoing changes

Save the current look as your own preset under the list of layouts. Settings backups are made automatically, also before every preset change. Go back to them in the **Settings backups** section with **Restore**.

## 5. Starting with the computer

In settings, section **System**, turn on **Start with Windows** (on other systems the name is similar). On Windows your wallpaper appears right after you log in, and the widgets arrive once SynDesk is ready. Holding Shift while logging in skips SynDesk that one time.

If you do not want the Windows desktop to show even for a moment, there is **SynDesk instead of Explorer (experimental)** in the same section. Read the description next to the button first. **Ctrl+Alt+Shift+E** brings the normal desktop back.

## 6. Turning it off and going back to the normal desktop

Open settings and at the very bottom, in the row **Turn SynDesk off**, click **Turn off** and confirm. You can also open the side panel, type `quit syndesk` and press Enter twice. The same option is in the menu of the SynDesk tray icon. The computer keeps running, and on Windows the taskbar and icons come back.

If the Windows taskbar does not come back, run `Przywroc Windows.bat` ("Restore Windows") from the program folder. After installation it is in `%LOCALAPPDATA%\Programs\SynDesk\resources\app`. You can paste that path into the File Explorer address bar.

## 7. Uninstalling

First turn off autostart in settings (section **System**) and turn SynDesk off.

- **Windows:** Settings > Apps > Installed apps > SynDesk > Uninstall. Uninstalling gives back the taskbar and icons.
- **Linux:** delete the AppImage file.
- **macOS:** move SynDesk from the Applications folder to the Trash.

Settings stay on disk so you can return to them. If you do not need them, delete the folder:

| System | Settings folder |
|---|---|
| Windows | `%APPDATA%\SynDesk` |
| Linux | `~/.config/SynDesk` |
| macOS | `~/Library/Application Support/SynDesk` |

Wallpapers are stored separately, in the `SynDesk` folder inside your pictures folder. Before deleting it, check that none of your own photos are there.

If you changed the mouse pointer in SynDesk, pick **Windows** in the **Mouse pointer** section before uninstalling. Change the lock screen background back in Windows settings.

## 8. Common problems

| Problem | What to do |
|---|---|
| The panel does not slide out from the edge | Check that opening on hover is on (Ctrl+Shift+F5 toggles it). In a full-screen game or video the panel stays closed on purpose. |
| A shortcut does not work | Another program has taken it. Settings will say so next to the shortcut. Set a different one. |
| Text is hard to see | Set **Desktop text colour** to Light or Dark, or dim the wallpaper more. |
| No player on the desktop | The music widget appears only when something is playing. |
| No weather or prices | They need the internet. Check the city name too. |
| The clock does not hide behind the picture | Click **Place the clock** in settings, section **System**. If you see "No good spot", this wallpaper or clock style will not work. "Giant" works best. |
| The computer is slow | Set **Performance** to **Light**. |
| I want to save battery | Open the top bar, click the battery and turn on **Energy saver**. Turning it off restores the previous system setting. On Windows, with the charger plugged in, the mode may start only after you unplug it. If there is no switch, the computer has no battery or the system does not offer it. |
| The computer is slowing down | Click the CPU and RAM widget on the desktop. You will see how much each program uses. Click a program to close it or force it to end. SynDesk does not close system programs. |
| I want other folders in Quick access | Settings, section **Shortcuts and icons**. You can hide the built-in places and add your own folders. The first-run wizard does the same. |
| An app shows a letter instead of an icon | In `%APPDATA%\SynDesk\okna.log` the line `ikona domyslna` ("default icon") says why. Set your own icon with a right click. |
| Windows asks "Select an app" | A file or address was opened that no program handles. `%APPDATA%\SynDesk\okna.log` has a line `okno "Wybierz aplikacje"` saying what triggered it. |
| A feature is greyed out | This system does not have it. The reason is written next to it. |
