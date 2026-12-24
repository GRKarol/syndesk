# SynDesk with AI help

An AI assistant can arrange your desktop for you: pick a look, widgets, shortcuts and colours. The version without AI is in `GUIDE.md`.

The assistant does not change anything in your system. It writes one file, `apply.json`, and SynDesk checks every field, backs up your settings and only then applies the changes. Each one can be undone.

## Before you start

1. Install and run SynDesk following sections 1 and 2 of `GUIDE.md`. You can close the wizard with **Skip**. On Windows, check on its second page first whether the taskbar should be hidden.
2. Leave SynDesk running. `apply.json` only works while the program is running.
3. Find `SKILL.md`, the description for the assistant. It is in the program folder, under `skill/syndesk-pulpit`:

| Installation | Full path |
|---|---|
| Windows | `%LOCALAPPDATA%\Programs\SynDesk\resources\app\skill\syndesk-pulpit\SKILL.md` |
| macOS | `/Applications/SynDesk.app/Contents/Resources/app/skill/syndesk-pulpit/SKILL.md` |
| Source folder | `skill/syndesk-pulpit/SKILL.md` |
| Linux, AppImage | the file is inside the package. Extract it with `./SynDesk-1.6.1-x86_64.AppImage --appimage-extract`, then look in `squashfs-root/resources/app/skill/syndesk-pulpit/SKILL.md` |

## Method A: an assistant with file access

For example Claude Code, or another assistant that can read and write files on your computer.

1. Open the assistant.
2. Paste the text below. In the first line put the path to `SKILL.md` from the table above.

```text
SynDesk instructions: [PASTE THE PATH TO SKILL.md]

Arrange my desktop in SynDesk. First read the instructions from the first line and follow them.
1. Save {} as apply.json in the SynDesk data folder, wait 3 seconds and read apply-result.json.
   You will see the screen resolution, apps, wallpapers and current layout. If the file does not appear within 10 seconds,
   tell me SynDesk is not running and stop.
2. Ask me at most three questions: what I use the computer for, what I want to see right away, calm or colourful.
3. Suggest one ready-made look from the instructions and any changes to widgets and shortcuts. Wait for my OK.
4. Save everything to apply.json, read apply-result.json and fix what is listed in "problems".
5. Tell me briefly what changed and how to undo it.
Write only apply.json (and the helper apply.tmp). Do not install, delete or change any other files.
```

3. Answer the questions. The change shows up on the desktop about a second after the file is saved.
4. If something is off, say it in a plain sentence, for example: "smaller clock on the right, no chart".

In Claude Code you can install these instructions permanently: copy the `syndesk-pulpit` folder to `~/.claude/skills/` (on Windows `%USERPROFILE%\.claude\skills\`). After that just write "arrange my desktop in SynDesk".

## Method B: a normal chat, no file access

1. Open `SKILL.md` in a text editor, copy all of it and paste it into the chat.
2. Add: "Prepare `apply.json` for me. My screen is 1920 by 1080, I use the computer for…, I want to see…". Give your own resolution.
3. Copy only the JSON from the reply, from the first brace `{` to the last `}`.
4. Save it in the data folder as `apply.json`:

| System | Data folder |
|---|---|
| Windows | `%APPDATA%\SynDesk` |
| Linux | `~/.config/SynDesk` |
| macOS | `~/Library/Application Support/SynDesk` |

In Windows Notepad choose **All files** as the type when saving. Otherwise you get `apply.json.txt`, which SynDesk will not notice.

5. After a moment `apply.json` disappears and `apply-result.json` appears next to it. If some changes did not go through, paste its contents into the chat and ask for a fix. The file lists your installed programs, so read it before you send it.

The simplest file to check that everything works:

```json
{ "preset": "zorza" }
```

## Undoing

Open settings (Ctrl+Shift+F10), section **Settings backups**, entry **Before apply.json**, button **Restore**.

## What the assistant cannot change with this file

- autostart, hiding the Windows taskbar and icons, the "SynDesk instead of Explorer" mode,
- shortcuts with system commands (`cmd`); SynDesk rejects such steps,
- anything outside SynDesk settings.

Only you can turn these on, in the program settings.

## Installing with AI help

If the assistant should also install the program from source, paste this to it inside the SynDesk folder:

```text
Read GUIDE.md and README.md in this folder. Check that I have Node.js 22 or newer; if not, tell me where to get it
and wait. Then run "npm ci" and "npm test". If the tests pass, run "npm start". Do not turn on autostart
or the "SynDesk instead of Explorer" mode. Do not click the power button: it shuts down the whole computer.
At the end, tell me what worked and what did not.
```
