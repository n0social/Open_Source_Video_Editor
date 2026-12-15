# Full buildset (V1.0 → V1.20)

**Companion docs:** [`FEATURES.md`](./FEATURES.md) (what) · [`BUILD_ORDER.md`](./BUILD_ORDER.md) (immediate sprint) · [`images/editor-ui-target-render.png`](./images/editor-ui-target-render.png) (UI target)

This is the **complete** implementation plan. Every checkbox in `FEATURES.md` maps to at least one **Build ID** below.

---

## Legend

| Field | Meaning |
|-------|---------|
| **ID** | Stable task reference (`B-1.4-03`) |
| **Type** | `UI` · `FE` (frontend logic) · `RS` (Rust/FFmpeg) · `INF` (CI/release) · `DOC` |
| **Deps** | Other Build IDs or version gates |
| **Status** | `done` · `partial` · `planned` (updated as we ship) |

---

## Workstreams (run across many versions)

| Stream | Owns | Key deliverables |
|--------|------|------------------|
| **S1 Platform** | Tauri, toolchain, installers, HW encode | Dev builds, signed releases, bundled FFmpeg |
| **S2 UI shell** | Mockup layout, tabs, tokens, chrome | Top bar, bin, program, inspector, timeline frame |
| **S3 Editor model** | Clips, tracks, playhead, gaps, tools | Data structures that all edits mutate |
| **S4 Playback** | Preview, JKL, frame step, meters | Program + later source monitor |
| **S5 Persistence** | Project JSON, autosave, relink, recovery | `.oseproj`, recent list |
| **S6 Export** | FFmpeg graph, presets, range, proxies | MP4 out, progress, chapters sidecar |
| **S7 Audio** | A1, waveforms, gain, crossfades | Separate audio pipeline |
| **S8 Trim suite** | Ripple, roll, slip, slide, extend | Timeline tools + engine |
| **S9 Compositing** | V2, opacity, PiP, titles, dissolves | Multi-track video + text |
| **S10 UX polish** | Shortcuts, a11y, snap, zoom, help | Power-user parity |

---

## Dependency graph (versions)

```mermaid
flowchart LR
  V10[V1.0 MVP] --> V11[V1.1 Source/IO]
  V11 --> V12[V1.2 Projects]
  V12 --> V13[V1.3 Shortcuts]
  V13 --> V14[V1.4 Timeline UX]
  V14 --> V15[V1.5 Delete modes]
  V15 --> V16[V1.6 Ripple trim]
  V16 --> V17[V1.7 Audio tracks]
  V17 --> V18[V1.8 Audio mix]
  V18 --> V19[V1.9 Replace]
  V19 --> V110[V1.10 Rolling]
  V110 --> V111[V1.11 Slip]
  V111 --> V112[V1.12 Slide]
  V112 --> V113[V1.13 Sequence]
  V113 --> V114[V1.14 Transitions]
  V114 --> V115[V1.15 Titles]
  V115 --> V116[V1.16 V2 track]
  V116 --> V117[V1.17 PiP]
  V117 --> V118[V1.18 Speed]
  V118 --> V119[V1.19 Markers]
  V119 --> V120[V1.20 Ship polish]
```

**Cross-cutting:** Start **undo/redo command stack** no later than **V1.4** (needed before ripple/slip). Start **command palette / shortcuts registry** at **V1.3**.

---

## V1.0 — First release (MVP)

**Theme:** Program monitor + single-track timeline + export. Shell matches mockup (V1/A1 row present; A1 inactive until V1.7).

| ID | Type | Task | FEATURES.md | Deps | Status |
|----|------|------|-------------|------|--------|
| B-0-01 | INF | `rust-toolchain.toml` + `cargo check` + npm build in CI | — | — | done |
| B-0-02 | INF | Linux `tauri build` smoke (optional artifact) | shell | B-0-01 | partial (CI smoke; tag upload pending) |
| B-1.0-01 | UI | Layout grid: media \| program+timeline \| inspector | shell | B-0-01 | done |
| B-1.0-02 | UI | Top bar: logo, project name, Export, settings, help — **no** transport | shell | B-1.0-01 | done |
| B-1.0-03 | UI | Project Media tab + search + grid | media bin | B-1.0-01 | done |
| B-1.0-04 | UI | Templates tab (disabled / “Coming soon”) | — | B-1.0-03 | done |
| B-1.0-05 | UI | Program monitor + bottom transport (full buttons) | preview | B-1.0-01 | done |
| B-1.0-06 | UI | Inspector: Edit tab only (trim, slice, delete, reorder) | timeline | B-1.0-01 | done |
| B-1.0-07 | UI | Effects / Transitions tabs visible, disabled state | — | B-1.0-06 | done |
| B-1.0-08 | UI | Timeline tools row + V1 track + footer zoom/snapping stubs | timeline | B-1.0-01 | done |
| B-1.0-09 | UI | Status line: timecode, export text, FFmpeg hint | status | B-1.0-02 | done |
| B-1.0-10 | FE | `tokens.css` drives all surfaces | design | B-1.0-01 | done |
| B-1.0-11 | FE | Bin asset store + append import to timeline | import | B-1.0-03 | done |
| B-1.0-12 | FE | Select, trim in/out, slice, lift delete, reorder | timeline | existing | done |
| B-1.0-13 | FE | Playhead scrub; program preview sync | preview | existing | done |
| B-1.0-14 | FE | Shortcuts: `Space`, `S` slice | preview | B-1.0-05 | done |
| B-1.0-15 | RS | ffprobe on import | import | existing | done |
| B-1.0-16 | RS | Export MP4 presets + progress events | export | existing | done |
| B-1.0-17 | RS | `assetProtocol` scopes for local preview | preview | existing | done |
| B-1.0-18 | FE | Import / Export dialogs + quality in UI | export | B-1.0-02 | done |
| B-1.0-19 | INF | README quick start + system deps | — | B-0-01 | done |
| B-1.0-20 | DOC | Mark V1.0 boxes in FEATURES.md | — | ship gate | done |

**V1.0.1 patch (optional):** B-1.0-21 RS+FE bin thumbnails (ffmpeg single-frame cache).

---

## V1.1 — Source monitor & three-point editing

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.1-01 | UI | Source monitor column (mockup: was merged into center — **split program/source** per FEATURES, or stack per mockup evolution) | source panel | V1.0 ship |
| B-1.1-02 | FE | Double-click bin → load source | source | B-1.1-01 |
| B-1.1-03 | FE | Mark in `I` / out `O` on source | I/O | B-1.1-02 |
| B-1.1-04 | FE | Source transport + timecode | source | B-1.1-02 |
| B-1.1-05 | FE | Insert edit `,` at playhead (split + push) | insert | B-1.1-03, S3 |
| B-1.1-06 | FE | Overwrite edit `.` at playhead | overwrite | B-1.1-03 |
| B-1.1-07 | FE | Subclip: only marked range to timeline | I/O | B-1.1-05 |
| B-1.1-08 | FE | Drag bin → timeline (rules: append / at playhead) | drag | B-1.1-05 |

---

## V1.2 — Projects

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.2-01 | FE | `.oseproj` schema: bin, sequence, trims, paths | save | V1.1 |
| B-1.2-02 | FE | Save / Save As / Open | save | B-1.2-01 |
| B-1.2-03 | UI | Recent projects on cold start | recent | B-1.2-02 |
| B-1.2-04 | FE | Relink missing media dialog | relink | B-1.2-02 |
| B-1.2-05 | FE | Autosave timer + toggle | autosave | B-1.2-02 |
| B-1.2-06 | FE | New / Close project (confirm dirty) | new/close | B-1.2-02 |
| B-1.2-07 | UI | Editable project title in top bar | title | B-1.2-02 |

---

## V1.3 — Keyboard & transport

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.3-01 | FE | JKL shuttle with speed steps | JKL | S4 |
| B-1.3-02 | FE | Frame step ←/→, Shift×5 | frame | S4 |
| B-1.3-03 | FE | Home / End sequence | transport | S3 |
| B-1.3-04 | UI | Shortcut overlay `?` | cheat sheet | registry |
| B-1.3-05 | FE | `Ctrl/Cmd+I`, `Ctrl/Cmd+M` | shortcuts | B-1.0-18 |
| B-1.3-06 | FE | Central shortcuts registry (all future keys) | — | — |

---

## V1.4 — Timeline ergonomics

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.4-01 | FE | Horizontal zoom slider + ctrl-wheel | zoom | S3 |
| B-1.4-02 | FE | Snap toggle `S` (playhead + edges) | snap | S3 |
| B-1.4-03 | FE | Drag trim handles on clips | trim handles | S3 |
| B-1.4-04 | FE | Hand tool / pan scroll `H` | pan | B-1.4-01 |
| B-1.4-05 | RS+FE | Clip thumbnail on timeline blocks | thumbnails | B-1.0-21 |
| B-1.4-06 | UI | Track header V1 (lock/eye stubs ok) | V1 label | B-1.0-08 |
| B-1.4-07 | FE | **Undo/redo command stack** (minimum for edits) | —* | S3 |

\*Not a separate FEATURES line today; required before V1.5+ — add to FEATURES when shipped.

---

## V1.5 — Delete modes

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.5-01 | FE | Lift delete (named, leaves gap) | lift | B-1.4-07 |
| B-1.5-02 | FE | Ripple delete `Shift+Delete` | ripple del | B-1.4-07 |
| B-1.5-03 | FE | User preference default delete | pref | B-1.5-02 |
| B-1.5-04 | FE | Select gap → ripple close all gaps | gaps | B-1.5-02 |

---

## V1.6 — Ripple trim

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.6-01 | FE | Ripple trim in/out drag modes | ripple trim | B-1.4-03 |
| B-1.6-02 | UI | Timeline tool: Ripple (Premiere `B`) | tool | B-1.6-01 |
| B-1.6-03 | FE | Tail clips ripple on duration change | engine | S3 |

---

## V1.7 — Audio fundamentals

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.7-01 | S3 | A1 track model linked to V1 | A1 | V1.0 |
| B-1.7-02 | UI | Show A1 row + waveform canvas | waveforms | B-1.7-01 |
| B-1.7-03 | FE | Expand/collapse track height | track height | B-1.7-02 |
| B-1.7-04 | RS+FE | Import audio-only files to bin/A1 | audio import | B-1.0-11 |
| B-1.7-05 | FE | Detach audio from video clip | detach | B-1.7-01 |
| B-1.7-06 | RS | Audio decode peaks cache for waveforms | waveforms | B-1.7-02 |

---

## V1.8 — Audio levels

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.8-01 | FE | Per-clip gain in inspector | gain | B-1.7 |
| B-1.8-02 | FE | Mute clip / solo A1 | mute/solo | B-1.7 |
| B-1.8-03 | UI | Peak meter on program monitor | meters | S4 |
| B-1.8-04 | RS | Export optional normalize -1 dBTP | normalize | B-1.0-16 |

---

## V1.9 — Replace & ripple overwrite

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.9-01 | FE | Replace edit from source selection | replace | B-1.1, V1.0 | done |
| B-1.9-02 | FE | Ripple overwrite length change | ripple OW | B-1.6 | done |
| B-1.9-03 | UI | Context menu: Replace | menu | B-1.9-01 | done |

---

## V1.10 — Rolling trim & split edits

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.10-01 | FE | Rolling edit at cut `N` | rolling | B-1.6 | done |
| B-1.10-02 | FE | Extend edit to playhead `E` | extend | B-1.6 | done |
| B-1.10-03 | FE | Split A/V in-out on clip (L/J prep) | split edit | B-1.7 | done |

---

## V1.11 — Slip edit

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.11-01 | FE | Slip tool `Y` + handle limits | slip | S8 | done |
| B-1.11-02 | UI | Inspector shows source in/out while slipping | slip UI | B-1.11-01 | done |

---

## V1.12 — Slide edit

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.12-01 | FE | Slide tool `U` | slide | S8 | done |
| B-1.12-02 | UI | Neighbor clip feedback during slide | slide UI | B-1.12-01 | done |

---

## V1.13 — Sequence settings

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.13-01 | FE | Sequence resolution + fps | sequence | S3 | done |
| B-1.13-02 | UI | Timeline dropdowns **16:9**, **Full** wired to settings | mockup chrome | B-1.13-01 | done |
| B-1.13-03 | UI | Safe margin overlay on program | safe margins | B-1.13-01 | done |
| B-1.13-04 | FE | Mixed fps import warning | conform | B-1.0-15 | done |
| B-1.13-05 | FE | Read rotation metadata (display) | rotation | B-1.0-15 | done |
| B-1.13-06 | UI | Inspector **Transform** sliders live (scale, position, rotation) | mockup inspector | B-1.13-01 | done |
| B-1.13-07 | UI | Inspector **Color** sliders live (brightness, contrast, saturation) | mockup inspector | RS color filter | done |
| B-1.13-08 | UI | Inspector **Video** opacity + blend mode | mockup inspector | B-1.13-06 | done |

---

## V1.14 — Transitions

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.14-01 | FE | Cross dissolve object between clips | dissolve | S9 | done |
| B-1.14-02 | RS | FFmpeg xfade + audio acrossfade on export | export | B-1.14-01 | done |
| B-1.14-03 | UI | Transitions tab: add crossfade | tab | B-1.14-01 | done |
| B-1.14-04 | FE | Resize transition duration on timeline | resize | B-1.14-01 | done |

---

## V1.15 — Titles

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.15-01 | S3 | Text clip type (duration, string, style) | titles | V1.16 or V2 |
| B-1.15-02 | UI | Timeline `T` tool creates text clip | tool | B-1.15-01 |
| B-1.15-03 | RS | Burn text via FFmpeg drawtext (or ASS) | export | B-1.15-01 |
| B-1.15-04 | UI | Font / size / color / alignment inspector | titles | B-1.15-01 |

---

## V1.16 — Second video track (V2)

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.16-01 | S3 | V2 track + compositing order | V2 | S9 |
| B-1.16-02 | FE | Place on top edit | place on top | B-1.1, B-1.16-01 |
| B-1.16-03 | UI | Track eye / lock on V1/V2 | mockup headers | B-1.16-01 |
| B-1.16-04 | RS | Composite export (overlay) | export | B-1.16-01 |

---

## V1.17 — Picture in picture

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.17-01 | FE | PiP corner presets | PiP | B-1.16 |
| B-1.17-02 | FE | Numeric position + scale | inspector | B-1.13-06 |
| B-1.17-03 | RS | Overlay filter chain on export | export | B-1.17-01 |

---

## V1.18 — Speed & duration

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.18-01 | FE | Per-clip speed % | speed | S3 |
| B-1.18-02 | FE | Fit to fill from marked source | fit to fill | B-1.1 |
| B-1.18-03 | RS | `setpts` + `atempo` chain; pitch toggle | export | B-1.18-01 |
| B-1.18-04 | RS | Rotate 90/180 on export | rotate | B-1.13-05 |

---

## V1.19 — Markers & export range

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.19-01 | FE | Sequence markers (color, note) | markers | S3 |
| B-1.19-02 | FE | Timeline in/out bars | range | S3 |
| B-1.19-03 | RS | Export only in/out range | export | B-1.19-02 |
| B-1.19-04 | RS | Optional YouTube chapters `.txt` sidecar | chapters | B-1.19-01 |

---

## V1.20 — Basics-complete polish

| ID | Type | Task | FEATURES.md | Deps |
|----|------|------|-------------|------|
| B-1.20-01 | INF | Bundle FFmpeg in Win/macOS/Linux installers | bundled FFmpeg | S1 |
| B-1.20-02 | RS | NVENC / QSV / VideoToolbox paths | HW encode | B-1.0-16 |
| B-1.20-03 | FE+RS | Proxy generation + “use proxies” toggle | proxies | B-1.4-05 |
| B-1.20-04 | FE | Undo depth preference + perf tuning | undo depth | B-1.4-07 |
| B-1.20-05 | UI | A11y: focus order, aria on transport | a11y | S2 |
| B-1.20-06 | FE | Crash recovery from autosave | recovery | B-1.2-05 |
| B-1.20-07 | DOC | Keyboard map PDF in repo | keyboard PDF | B-1.3-06 |
| B-1.20-08 | INF | Release builds all platforms on tag | releases | B-0-02 |

**Worker F (release / infra) — landed on `cursor/release-inf-f-8a33`:** B-1.20-08 workflow [`.github/workflows/clipcraft-release.yml`](../.github/workflows/clipcraft-release.yml) (matrix: Ubuntu / macOS / Windows; tag `v*` or `workflow_dispatch`). **B-1.20-01** (bundled FFmpeg + `bundle.resources` + CI verify) — run `bundle-ffmpeg.sh` and `verify-bundled-ffmpeg.sh` before/after `tauri build` (see [`FFMPEG.md`](FFMPEG.md)). **B-0-02** stays **partial** until a tagged release run uploads installers successfully.

---

## UI mockup chrome → version map

| Mockup element | Functional version |
|----------------|-------------------|
| Project Media grid + search | V1.0 |
| Templates tab | Post–V1.0 (content TBD; stub V1.0) |
| Program transport (only under monitor) | V1.0 |
| Top bar Export only (no duplicate transport) | V1.0 |
| Timeline tool: selection | V1.0 |
| Timeline tool: razor / slice | V1.0 |
| Timeline tool: text `T` | V1.15 |
| Timeline tool: link / pencil / eraser | V1.10–V1.12 (map to slip/slide/ripple) |
| 16:9 / Full dropdowns | V1.13 |
| V2 + V1 + A1 + A2 rows | V1.7 (A1), V1.16 (V2), V1.8+ (A2 voiceover) |
| Fade transition block | V1.14 |
| fx badges on clips | V1.14+ (Effects tab) |
| Inspector Edit sliders | V1.13 (transform/color/video) |
| Effects / Transitions tabs | V1.14 |
| Zoom footer + Snapping toggle | V1.4 |
| Settings / Help | V1.0 stub → V1.3 help overlay |

---

## Feature coverage audit (FEATURES.md → buildset)

| FEATURES section | Build IDs |
|------------------|-----------|
| V1.0 (all bullets) | B-1.0-xx |
| V1.1 | B-1.1-xx |
| V1.2 | B-1.2-xx |
| … | … |
| V1.20 | B-1.20-xx |

**Principles row “bundle FFmpeg by V1.5” vs V1.20 task:** early **B-INF-FFmpeg-optional** at V1.0.6 (wizard); full **B-1.20-01** bundling at release polish.

---

## Recommended merge strategy (PRs)

| PR train | Versions | Rationale |
|----------|----------|-----------|
| **Train A** | V1.0 | Shippable MVP + shell |
| **Train B** | V1.1 – V1.3 | Editing literacy + projects + keys |
| **Train C** | V1.4 – V1.6 | Timeline feel + delete/ripple |
| **Train D** | V1.7 – V1.10 | Audio + advanced trim |
| **Train E** | V1.11 – V1.13 | Slip/slide + inspector depth |
| **Train F** | V1.14 – V1.18 | Transitions, titles, V2, speed |
| **Train G** | V1.19 – V1.20 | Markers + ship |

---

## Immediate execution queue (unchanged)

See **[`BUILD_ORDER.md`](./BUILD_ORDER.md)** for the **first two weeks of coding** (B-0-01 through B-1.0-19). That file is a slice of this buildset, not a separate plan.

---

## Post–V1.20 / V2.0 backlog (not scheduled)

From FEATURES “After V1.20”: LUTs, transition library, multicam, stabilization, proxies+ — create `BUILDSET-V2.md` when V1.10 ships.

---

*Last updated: 2026-12-13. Update **Status** columns in version tables as tasks land.*