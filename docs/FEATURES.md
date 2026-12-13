# Features

This document lists what the **open-source offline video editor** in this repository will include. The desktop app source lives in [`clipcraft/`](../clipcraft/) (folder name is temporary until we pick a final product name).

## Product name

**“ClipCraft” is not the final name** — it was a working codename only. The GitHub repo is [Open_Source_Video_Editor](https://github.com/n0social/Open_Source_Video_Editor). We will rename the app, window title, and folders once you choose a name.

**Principles (every version):**

- Download and run on your computer — **no online account** required to edit
- **No ads** and **no watermarks** on exports
- **Offline** editing and export (after install)
- **Lightweight** compared to full professional suites
- **Simple** workflow: import → arrange → slice → export

---

## Version 1.0 — First release (MVP)

What we ship so someone can edit real videos day one.

### Import & media

- [ ] Open video files from disk (MP4, MOV, MKV, WebM, AVI, M4V)
- [ ] Import **multiple files** in one session
- [ ] Read duration and basic info (resolution, has audio) via FFmpeg/ffprobe
- [ ] **Never upload** your footage to a server

### Timeline

- [ ] **Single video track** — clips play in order, one after another
- [ ] **Select** a clip on the timeline
- [ ] **Trim** clip start and end (in/out points in seconds)
- [ ] **Slice (split)** at the playhead — cut one clip into two
- [ ] **Delete** a clip from the timeline (source file on disk is untouched)
- [ ] **Reorder** clips (move earlier / later in the sequence)
- [ ] **Playhead** — click timeline or scrubber to move the current time

### Preview (program monitor)

- [ ] Preview the sequence under the playhead
- [ ] **Play / pause** transport
- [ ] Time display: current position and total length

### Export

- [ ] Export the timeline to a **single MP4** file
- [ ] Choose save location on disk
- [ ] **Quality presets:**
  - **High** — best quality, larger file
  - **Balanced** — default for sharing
  - **Compact** — smaller file (about 720p cap)
- [ ] Progress messages while rendering (segment + merge phases)
- [ ] **No watermark** burned into the export

### Desktop app

- [ ] Native window (Tauri) on **Windows, macOS, Linux**
- [ ] File open/save dialogs
- [ ] FFmpeg on the system PATH, or **bundled FFmpeg** in installers (target)

### Explicitly **not** in v1.0

- Cloud sync, stock libraries, or AI that needs the internet
- Multi-track stacking, PiP, transitions, titles, color grading
- Built-in ads or “upgrade to remove watermark” flows

---

## Version 1.1 — Quality of life

- [ ] **Save / open project** (JSON: clips, trims, order — media stays as files on disk)
- [ ] **Undo / redo** for timeline edits
- [ ] **Keyboard shortcuts** (import, export, slice, play, delete, frame step)
- [ ] **Timeline zoom** (horizontal)
- [ ] **Drag trim handles** on clips in the timeline
- [ ] **Snap playhead** to clip edges (optional)
- [ ] Export **only a range** between in/out markers

---

## Version 1.2 — Audio & compatibility

- [ ] Dedicated **audio track** (A1) under video
- [ ] Import audio-only files (WAV, MP3)
- [ ] Per-clip **volume** and mute
- [ ] **90° rotate** on export
- [ ] Optional **hardware encoding** (NVENC, VideoToolbox) where available

---

## Version 2.0 — Still simple, a bit more power

- [ ] **Crossfade** transition between adjacent clips
- [ ] Basic **text titles** (one style, safe margins)
- [ ] **Second video track** for simple overlays
- [ ] Optional **proxy** workflow for heavy 4K on weak machines

---

## Design & UI (reference)

Detailed layout and color tokens are in [`CLIPCRAFT_PRODUCT_SPEC.md`](./CLIPCRAFT_PRODUCT_SPEC.md) (filename will be renamed with the product).

**Look:** DaVinci Resolve–style structure (monitor + timeline), Premiere-style simplicity (one editing mode).

**Colors (confirmed):**

| Hex | Role |
|-----|------|
| `#2C3333` | App / timeline background |
| `#27374D` | Panels, clips |
| `#526D82` | Buttons, selection |
| `#9DB2BF` | Muted text, playhead |

---

## How to read checkboxes

- Unchecked `[ ]` — planned
- Checked `[x]` — implemented and shipped in that version

We will update this file as features land in the codebase.

---

## Suggested product names (optional)

If you want alternatives to the ClipCraft codename, pick one or suggest your own:

- **OpenCut** — short, describes what it does
- **Offline Cut** — literal, search-friendly
- **Greyframe** — matches the grey + blue UI
- **Keep repo title as display name:** “Open Source Video Editor”

Reply with the name you want and we will rename the app, `tauri.conf.json`, and folder paths in a follow-up change.