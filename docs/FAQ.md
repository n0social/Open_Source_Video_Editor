# RenderEdit Studio — FAQ

Short answers for the offline desktop editor in [`clipcraft/`](../clipcraft/). For the feature roadmap see [`FEATURES.md`](./FEATURES.md).

---

## Welcome & projects

**How do I start?**  
Launch the app, pick **New project** or **Open project** on the welcome screen. Your timeline opens in the editor.

**What is a `.prj` file?**  
Your saved project (timeline, bins, settings). Legacy `.oseproj` files still open. **Export video** produces an MP4 — that is not your project file.

**Recent projects**  
The project menu (chevron next to the title) lists recently opened `.prj` paths.

---

## Save & export

**Save project vs export video**  
- **Save project** / **Save project as…** — writes `.prj` to disk.  
- **Export video** — encodes MP4 via FFmpeg.

**Save before export**  
If you have unsaved timeline changes, the app may ask you to save before export so the encode matches what you expect on disk.

**Export quality**  
High, Balanced, or Compact (720p cap). Defaults can be changed in **Settings** (gear icon).

**Normalize audio**  
Optional peak normalize to −1 dBTP during export. Toggle per export or set a default in **Settings**.

**YouTube chapters**  
When you have timeline markers, export can write a `_chapters.txt` sidecar next to the MP4.

**Last export folder**  
The save dialog suggests the folder of your previous export (stored in app preferences).

---

## Shortcuts

Press **`?`** in the editor is **help** — opens this FAQ on GitHub in your browser.

Common keys (desktop):

| Action | Key |
|--------|-----|
| Play / pause | Space |
| Toggle snap | S |
| Split at playhead | C |
| Mark in / out (source or timeline) | I / O |
| Delete (lift or ripple per default) | Delete |
| Ripple delete | Shift+Delete |
| Shortcut list overlay | See in-app overlay (keyboard help) |

Full list is available from the editor shortcut overlay.

---

## Offline media

If source files move or are missing, clips show as **offline** in the media bin. They cannot be dragged to the timeline until relinked.

**Relink** — use the relink flow to point at a new file or **batch relink from folder** (match by filename).

**Export** — export is blocked while any timeline clip is offline.

---

## Export range (in / out)

Set export in/out on the timeline to export only part of the sequence. If you change in/out or sequence length after opening the export dialog, confirm the range again before choosing a save location.

---

## Recovery & autosave

While you edit, the app can write a **recovery snapshot** to app data on a schedule (configurable in **Settings**: Off, 1, 2, 5, or 10 minutes).

- Recovery is not a substitute for **Save project**.  
- After a crash, you may be prompted to restore from recovery if it is newer than your last saved `.prj`.  
- Autosave pauses during export; an interrupted export may be noted on next launch.

**Reveal app data folder** — in **Settings**, opens the folder containing `prefs.json` and recovery files.

---

## FFmpeg

RenderEdit Studio encodes through **FFmpeg**. Installers bundle FFmpeg where possible; the **About** dialog shows which FFmpeg binary is in use.

If export fails, check the About FFmpeg line and ensure source media paths are valid and online.

---

## Settings & About

- **Gear (⚙)** — **Settings** (autosave, delete mode, export defaults, FAQ, app data folder).  
- **?** — open this FAQ on GitHub.  
- **About** — version, FFmpeg status, release notes and repo links (from Settings → About).

---

## More help

- [`FEATURES.md`](./FEATURES.md) — version roadmap  
- [`SAVE_EXPORT_SYSTEM.md`](./SAVE_EXPORT_SYSTEM.md) — save/export design notes  
- [GitHub repository](https://github.com/n0social/Open_Source_Video_Editor)