# Features roadmap (V1.0 → V1.20)

What the **open-source offline video editor** in this repo will include. We take **basic editing patterns** from professional tools and ship them in small, offline-friendly releases—without cloud accounts, ads, or export watermarks.

**App name:** **RenderEdit Studio** (user-facing; repo folder stays [`clipcraft/`](../clipcraft/) for now).

**Implementation plan:** [`BUILDSET.md`](./BUILDSET.md) maps every item below to build tasks and versions.

**FAQ (in-app help):** [`FAQ.md`](./FAQ.md) — opened from the **?** button in the editor title bar.

---

## Research baseline: what “basics” mean in Premiere & Resolve

Both editors share the same **mental model** for cut-down editing. We copy that model, not their full pro feature set.

| Concept | Adobe Premiere Pro | DaVinci Resolve (Edit page) | Our plan |
|--------|-------------------|---------------------------|----------|
| **Bins** | Project panel — imported media | Media Pool | V1.0 bin → V1.2 project file |
| **Source viewer** | Source Monitor — one clip, set in/out | Source Viewer — mark clips | V1.1 |
| **Program viewer** | Program Monitor — sequence preview | Timeline Viewer | V1.0 |
| **Mark in / out** | `I` / `O` on source or timeline | `I` / `O`; optional split A/V marks | V1.1 / V1.10 |
| **Insert edit** | Inserts at playhead, pushes rest | Smart Insert / Insert — splits if mid-clip | V1.1 |
| **Overwrite edit** | Overwrites at playhead | Overwrite | V1.1 |
| **Append** | Often drag to end | Append at End (`Shift+F12`) | V1.0 |
| **Ripple overwrite** | — | Replace shot, ripple timeline | V1.9 done |
| **Razor / blade** | Razor tool `C` | Blade `B` | V1.0 (slice) |
| **Selection** | `V` | Selection | V1.0 |
| **Trim clip edges** | Drag edges; Ripple `B`, Rolling `N` | Smart trim; ripple/roll/slip/slide | V1.0 numeric → V1.4 drag → V1.6–V1.12 |
| **Ripple delete** | — | `Shift+Delete` closes gap | V1.5 |
| **Lift delete** | Delete leaves gap (Premiere) | Variants | V1.5 |
| **Slip / slide** | `Y` / `U` | Slip / slide trim modes | V1.11–V1.12 |
| **Snap** | `S` toggles snap | Snap | V1.4 |
| **JKL shuttle** | J/K/L playback | J/K/L | V1.3 |
| **Tracks** | V1–Vn, A1–An | Video/audio tracks | V1.0 one video → V1.7 audio → V1.16 V2 |
| **Waveforms** | Audio track display | Waveforms in timeline | V1.7 |
| **Transitions** | Cross dissolve in Effects | Edit page transitions | V1.14 |
| **Titles** | Type tool `Ctrl/Cmd+T` | Titles in toolbox | V1.15 |
| **Speed / duration** | Rate Stretch `R`, Speed/Duration | Fit to Fill | V1.18 |
| **Export** | Export panel | Deliver page (we stay in Edit + export) | V1.0 |

**Sources:** [Adobe basic workflow](https://helpx.adobe.com/premiere-pro/using/basic-workflow.html), [Resolve Edit (Blackmagic)](https://www.blackmagicdesign.com/products/davinciresolve/edit), Emerson Premiere tools overview, Resolve Editor’s Guide (trim/split-edit concepts).

**Out of scope for V1.x:** Lumetri/Fusion/Fairlight depth, After Effects dynamic link, Team Projects, stock/adobe cloud, AI cloud tools, multicam, advanced color scopes.

---

## Principles (every version)

- Offline-first: core edit and export work **without internet**
- **No ads** and **no watermarks** on exports
- Lightweight Tauri app + FFmpeg (bundle FFmpeg in installers — target by V1.5)
- One primary **Edit** mode (Resolve structure, Premiere simplicity)—no page switching in V1.x

---

## Version map at a glance

| Version | Theme |
|---------|--------|
| **1.0** | First cut: bin, timeline, program monitor, append, trim, slice, export |
| **1.1** | Source monitor, I/O marks, insert & overwrite |
| **1.2** | Project save/open, recent projects |
| **1.3** | Shortcuts: JKL, I/O, frame step, tool hints |
| **1.4** | Timeline zoom, snap, drag-trim handles |
| **1.5** | Ripple delete & lift delete |
| **1.6** | Ripple trim (one-sided) |
| **1.7** | Audio track A1 + waveforms |
| **1.8** | Clip gain, mute, solo; basic audio meters (peak) |
| **1.9** | Replace edit & ripple overwrite |
| **1.10** | Rolling edit at cut; split edits (J/L cut prep) |
| **1.11** | Slip edit |
| **1.12** | Slide edit |
| **1.13** | Sequence settings (resolution, frame rate, safe margins) |
| **1.14** | Video + audio crossfade transitions |
| **1.15** | Basic titles (text layer) |
| **1.16** | Second video track (V2), place on top |
| **1.17** | PiP presets (corner scale/position) |
| **1.18** | Speed / duration, fit to fill |
| **1.19** | Timeline markers, in/out export range |
| **1.20** | Release polish: HW encode, proxy clips, undo stack limits, accessibility pass |

---

## V1.0 — First release (MVP)

_Goal: someone can finish a simple YouTube-style cut today._

### Application shell

- [x] Desktop app window (Tauri) — Win / macOS / Linux targets
- [x] **Media bin** panel listing imported files (name, duration; thumbnail in V1.0.1 / B-1.0-21)
- [x] **Starter Templates tab** — removed from scope (2026-12-14); media bin is **Project Media** only
- [x] **Program monitor** + transport scrubber
- [x] **Timeline** (one video track); audio follows video until V1.7
- [x] Toolbar: Import · Slice · Export
- [x] Status: timecode, export progress, FFmpeg version hint

### Import & media

- [x] Open videos from disk (MP4, MOV, MKV, WebM, AVI, M4V)
- [x] Multi-file import in one session
- [x] ffprobe: duration, resolution, has audio
- [x] No upload; all paths stay local

### Timeline editing (Resolve blade + Premiere razor equivalent)

- [x] **Append** new imports to end of sequence
- [x] Select clip
- [x] **Trim in / out** (inspector, seconds)
- [x] **Slice** at playhead (toolbar + `C`; snap uses `S` from V1.4)
- [x] Delete clip (lift / ripple modes — V1.5)
- [x] Move clip earlier / later
- [x] Playhead scrub (timeline + transport)
- [x] **Snap off** by default (toggle `S` from V1.4)

### Preview

- [x] Play / pause (`Space`)
- [x] Current / total timecode

### Import & export UI (B-1.0-18)

- [x] **Import** dialog: supported formats, append to timeline vs bin-only
- [x] **Export** dialog: quality preset with documented CRF / scale behavior
- [x] Keyboard: `Ctrl/Cmd+I` import (timeline), `Ctrl/Cmd+M` import (bin only)
- [x] **Bin preview:** click imported bin item → program monitor playback/scrub (no trim/split/inspector edit until clip is on timeline)

### Export

- [x] Export single **MP4** to user-chosen path
- [x] Presets: High (CRF 18), Balanced (CRF 23), Compact (CRF 28, ≤1280px wide)
- [x] Progress events (segment + merge)
- [x] No watermark

### Not in V1.0

- Source monitor, insert/overwrite, ripple tools, second track, transitions, titles, color page

---

## V1.1 — Source monitor & three-point editing lite

_Premiere: double-click clip → Source Monitor. Resolve: source viewer + I/O._

- [x] **Source monitor** panel (left of program monitor)
- [x] Double-click bin item → loads source (click also loads source monitor)
- [x] **Mark in** (`I`) and **mark out** (`O`) on source
- [x] Source transport + current frame timecode
- [x] **Insert edit** at playhead (`,`) — pushes timeline right; split clip if needed
- [x] **Overwrite edit** at playhead (`.`) — replaces span under playhead
- [x] Add only marked portion of source (subclip) to timeline
- [x] Drag from bin to timeline (append or at playhead — define drop rules)

---

## V1.2 — Projects

- [x] **Save project** (`.prj` JSON): bin, sequence, trims, not duplicate media (legacy `.oseproj` opens)
- [x] **Welcome** start / open on launch (desktop open dialog filters `.prj`)
- [x] **Open project** relink missing media dialog (per-asset + batch folder relink)
- [x] **Recent projects** list on home/start
- [x] Autosave every N minutes (optional toggle — Settings / About; **Off** disables interval)
- [x] New project / close project (welcome **Start new project**; editor **Back to welcome…** with unsaved guard)

---

## V1.3 — Keyboard & transport (Premiere/Resolve parity)

- [x] **JKL shuttle** (J reverse, K pause, L forward; multi-tap speed steps)
- [x] Frame step **← / →** (Shift = 5 frames)
- [x] Go to sequence start / end (`Home` / `End`)
- [x] Shortcut cheat sheet in app (`?`)
- [x] Import `Ctrl/Cmd+I`, Export `Ctrl/Cmd+M` (Premiere muscle memory)

---

## V1.4 — Timeline ergonomics

- [x] **Horizontal zoom** (slider + `Ctrl/Cmd` scroll)
- [x] **Snap** toggle (`S`) — playhead and edges
- [x] **Drag trim handles** on clip ends in timeline
- [x] **Hand tool** / scroll pan (middle-mouse or `H`)
- [x] Clip thumbnails on timeline blocks (first frame; Tauri/ffmpeg cache)
- [x] Track header label (V1 active row)
- [x] **Undo / redo** command stack (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`)

---

## V1.5 — Delete modes

- [x] **Lift delete** — remove clip, leave gap (timeline gap blocks)
- [x] **Ripple delete** — remove clip, close gap (`Shift+Delete` Resolve-style)
- [x] Preference: default delete mode (timeline footer + localStorage)
- [x] Clear all gaps on track (select gap → Delete or inspector)

---

## V1.6 — Ripple trim

- [x] Drag clip **in-point** with ripple: earlier clips unchanged, tail ripples
- [x] Drag clip **out-point** with ripple: following clips move
- [x] Trim tool mode indicator (Premiere Ripple Edit `B` equivalent)

---

## V1.7 — Audio fundamentals

- [x] **Audio track A1** linked/unlinked from V1 clip
- [x] **Waveforms** on A1: FFmpeg min/max envelope per bucket (mono downmix), resampled to clip pixels, disk-cached (`audio_peaks/`, `peaks_v2_minmax`)
- [x] Expand/collapse track height
- [x] Import **audio-only** (WAV, MP3, AAC, FLAC)
- [x] Detach audio from video clip (duplicate audio to A1, mute V1 link — simple)

---

## V1.8 — Audio levels

- [x] Per-clip **gain** slider (inspector)
- [x] **Mute** clip audio
- [x] **Solo** track A1
- [x] Simple **peak meter** on program playback (stereo)
- [x] Normalize peak on export (optional checkbox, -1 dBTP target)
- [x] Export mixes **standalone / detached A1** (`a1_mix`); audio-only timeline exports from A1; detached edits mute V1 bed

---

## V1.9 — Replace & ripple overwrite

_Resolve: replace shot / ripple overwrite._

- [x] **Replace edit** — drop new source into selected clip slot (match duration or trim source)
- [x] **Ripple overwrite** — new shot length ripples timeline tail
- [x] Context menu on clip: Replace from source selection

---

## V1.10 — Rolling trim & split edits

- [x] **Rolling edit** at cut (`N` in Premiere) — adjust cut point between two clips, fixed total length
- [x] **Extend edit** to playhead (Resolve `E` style) for selected edge
- [x] **Split edit prep**: separate audio in/out vs video in/out on same clip (basic L/J cut)

---

## V1.11 — Slip edit

_Premiere Slip `Y`._

- [x] Slip tool: drag clip content left/right without moving timeline position
- [x] Inspector shows source in/out while slipping
- [x] Limit slip to available media handles

---

## V1.12 — Slide edit

_Premiere Slide `U`._

- [x] Slide tool: move clip forward/back, ripple neighbors
- [x] Visual feedback for overwritten/shrunk neighbors

---

## V1.13 — Sequence settings

- [x] Sequence preset: resolution, fps (display + export respect)
- [x] Safe margin overlay (title safe / action safe)
- [x] Mixed frame rate warning on import (auto conform strategy documented)
- [x] Rotation metadata read (display only until export rotate in V1.18)
- [x] Inspector transform + video (opacity/blend) live on Edit tab (B-1.13-06, B-1.13-08)

---

## V1.14 — Transitions

_Premiere: dissolve in Effects; Resolve: transition library._

- [x] **Cross dissolve** between adjacent clips (default 12 frames, adjustable)
- [x] **Audio crossfade** matched to video dissolve
- [x] Transition resize by dragging boundary
- [ ] No transition library store in V1.14 — crossfade only

---

## V1.15 — Titles

_Premiere: Type tool; Resolve: Text+ title._

- [x] Built-in **text clip** on V2 (or dedicated title track)
- [x] Font, size, color, alignment (small set)
- [x] Duration by trimming title clip
- [x] Burn titles into export (no separate alpha export required in V1.15)

---

## V1.16 — Second video track

_Resolve: Place on Top; Premiere: V2._

- [x] **V2** track above V1
- [x] **Place on top** edit from source at playhead (`'` shortcut)
- [x] Track visibility / lock toggles
- [x] Composite: V2 over V1 (opacity 100% only in V1.16)

---

## V1.17 — Picture in picture

- [x] PiP **presets**: corners + center (25% / 33% scale) on V2 clips
- [x] Numeric position + scale in inspector (transform section)
- [x] Export: V2 overlay filter chain with transparent PiP padding
- [ ] Optional border/shadow (simple) — deferred

---

## V1.18 — Speed & duration

_Premiere: Rate Stretch / Speed-Duration; Resolve: Fit to Fill._

- [x] **Speed** percent per clip (50%–200% sane range)
- [x] **Fit to fill** — marked source fills selected timeline duration (FFmpeg `setpts`)
- [x] Maintain pitch toggle (audio `atempo` chain, best-effort)
- [x] **90° / 180° rotate** on export per clip (`transpose` for 90° steps)

---

## V1.19 — Markers & export range

- [x] **Sequence markers** on timeline (comment, color)
- [x] **In / out** bars on timeline for export range
- [x] Export **selection only** (between in/out)
- [x] **Marker chapters** → YouTube chapter text file sidecar (optional export)

---

## V1.20 — “Basics complete” polish

_Last pass before we call the 1.x line “full basics parity” with NLEs._

- [x] **Bundled FFmpeg** in all installers (no PATH setup) — B-1.20-01; see [`FFMPEG.md`](./FFMPEG.md)
- [ ] **Hardware encoding** when available (NVENC, QSV, VideoToolbox)
- [ ] **Proxy media** — generate half-res offline copies; toggle use proxies
- [ ] **Undo history** depth setting; performance on long timelines
- [ ] **Accessibility**: focus order, screen reader labels on transport, high-contrast mode
- [x] **Crash recovery** from autosave (recovery snapshot + welcome **Restore** dialog)
- [ ] Documented **keyboard map** PDF in repo
- [x] GitHub **release workflow** for Win/macOS/Linux ([`clipcraft-release.yml`](../.github/workflows/clipcraft-release.yml); draft release on `v*` tag)
- [x] **Ship polish (0.20.0)** — about dialog, footer version, export success copy, [`SHIP_V1.20.md`](./SHIP_V1.20.md), smoke checklist

---

## Design & UI

- Layout: [product spec](./CLIPCRAFT_PRODUCT_SPEC.md) — Resolve monitor/timeline layout, Premiere-simple chrome
- Colors: `#2C3333` · `#27374D` · `#526D82` · `#9DB2BF`
- **Approved UI reference:** [editor-ui-target-render.png](./images/editor-ui-target-render.png) — **Full template** (match [`layout-inspiration-reference.png`](./images/layout-inspiration-reference.png) structure: media grid, full transport, inspector sliders, timeline tools + 16:9/Full, V2/V1/A1/A2) with **purple replaced by** `#2C3333` · `#27374D` · `#526D82` · `#9DB2BF`. Edit [`mockup-source.html`](./images/mockup-source.html) and re-screenshot; do not simplify layout. Tokens: `clipcraft/src/styles/tokens.css`.

---

## Checkbox legend

- `[x]` — shipped in that version (or already in codebase toward V1.0)
- `[ ]` — planned

We update checkboxes as each version ships. Versions are **sequential**; patch releases (1.0.1) are bugfixes only.

---

## Post-MVP — Save / export UX & settings

_Wave 3 on `cursor/clipcraft-mvp-8a33` (`cursor/wave3-integration-8a33` train). See [`SAVE_EXPORT_SYSTEM.md`](./SAVE_EXPORT_SYSTEM.md)._

- [x] **Unsaved changes** guard — welcome, open project, window close
- [x] **Save before export** prompt when project is dirty
- [x] **Stale export range** warning when in/out drifted since export dialog opened
- [x] **Offline media** blocking + bin badges; relink batch from folder
- [x] **Settings** dialog — autosave interval, default export quality / normalize / chapters
- [x] **FAQ** in-app help (`?`) — [`FAQ.md`](./FAQ.md)

---

## Post-MVP — Effects Pack 1

_Inspector Effects tab stack + timeline FX badge; FFmpeg export (`cursor/effects-pack1-8a33`)._

- [x] Reorderable **effects stack** on Effects tab (add / remove / enable / per-effect params)
- [x] **FX badge** on timeline clips when the stack is non-empty (or non-100% speed)
- [x] **Gaussian blur** (`gblur`), **noise**, **mosaic** (`pixelize`), **posterize**, **crop** export on clip segments
- [x] `effects[]` with `params` round-trip in `.prj` save/open
- [x] Program preview (Tier A CSS) for blur, crop, mosaic, sharpen, vignette; export authoritative
- [x] Additional catalog effects **sharpen** (`unsharp`) and **vignette** (export + approx preview)

### Still open (effects / transitions follow-ups)

- [ ] **Program monitor transition preview** — crossfade and library types are **export-accurate**; program scrub does not composite transitions yet
- [ ] **Transition library UI** — export supports dip/wipe/iris wire types; inspector/timeline picker remains **cross dissolve** only (V1.14 scope)
- [ ] **Audio effects pack B+** — see [`research/AUDIO_EFFECTS_PACKAGES.md`](./research/AUDIO_EFFECTS_PACKAGES.md) · **Post-MVP-AU** in [`BUILD_QUEUE.md`](./BUILD_QUEUE.md)

---

## After V1.20

V2.0 opens **optional** pro-adjacent features (LUTs, more transitions, multicam, stabilization) only if we keep the “simple offline editor” promise. See `CLIPCRAFT_PRODUCT_SPEC.md` for early V2 notes.

---

## Preview polish gate (train appendix)

- **Playback vs edit gate:** Program/source scrub and play are not blocked when no timeline clip is selected; destructive edits (trim, inspector, ripple, effects) still require program focus + selection.
- **Looks:** Grayscale and Cinematic presets map to clip color sliders; custom LUT files remain post-MVP.
- **Waveforms:** A1 placement prefetches FFmpeg peak cache; timeline shows a loading skeleton until peaks decode.
- **Export normalize:** Optional peak normalize skips `loudnorm` when the export has no audible audio.

---

## Naming

**RenderEdit Studio** is the product name; `clipcraft/` is the internal repo folder. “ClipCraft” is a deprecated codename only.