# RenderEdit Studio build agent assignments (V1.0 → V1.20 + platform)

**Integration branch:** `cursor/clipcraft-mvp-8a33`  
**Source of truth:** [`BUILDSET.md`](./BUILDSET.md), [`FEATURES.md`](./FEATURES.md), [`research/COLOR_GRADING_DECISION.md`](./research/COLOR_GRADING_DECISION.md)  
**PR merge trains:** A (V1.0) · B (V1.1–V1.3) · C (V1.4–V1.6) · D (V1.7–V1.10) · E (V1.11–V1.13) · F (V1.14–V1.18) · G (V1.19–V1.20)

---

## Executive summary

RenderEdit Studio ships as a **serial editor-core** pipeline with **bounded parallelism** everywhere else.

| Rule | Detail |
|------|--------|
| **One editor-core owner** | At most **one** agent mutates `useEditor.ts`, timeline clip types, undo/command stack, and insert/ripple/slip/slide engines at a time. |
| **Parallel only when disjoint** | Second agents may run in parallel if they touch **disjoint paths** (e.g. Rust-only `ffmpeg.rs` export filters while another agent does `ProgramMonitor` JKL). |
| **Schema lead merges first** | Any version that changes clip/sequence/project JSON: **Lead** lands types + migration stub; Workers follow same branch or rebase once. |
| **Hot files** | `clipcraft/src/hooks/useEditor.ts` · timeline clip/type modules · `InspectorPanel` / inspector tabs · timeline components · `src-tauri/src/ffmpeg.rs` · Tauri `commands.rs` / command handlers |
| **Coordinator-only** | PR **train merges** (integration into `cursor/clipcraft-mvp-8a33`) — no feature implementation. |
| **Research → implementation** | Docs for color, transitions, blend modes, effects, templates are **merged**; implementation follows BUILD IDs below (not open-ended research agents). |

### MVP / platform completion snapshot (on `cursor/clipcraft-mvp-8a33`)

| Scope | Status | Notes |
|-------|--------|--------|
| **V1.0 core** (B-1.0-01 … B-1.0-17, B-1.0-19) | **done** | Shell, bin, timeline, export, preview |
| **B-1.0-18** Import/Export dialogs + quality | **done** | Import modal (dest + formats); export modal + CRF hints |
| **B-1.0-20** FEATURES.md checkboxes | **done** | V1.0 section matches MVP on integration branch |
| **B-0-01** CI toolchain | **done** | |
| **B-0-02** Linux `tauri build` smoke + artifacts | **partial** | CI smoke + release paths; tagged upload validates completion |
| **B-1.20-08** Release workflow | **done** | `cursor/release-inf-f-8a33` |
| **B-1.20-01** Bundled FFmpeg in installers | **done** | `bundle.resources`, `bundle-ffmpeg.sh`, `verify-bundled-ffmpeg.sh`, CI/release smoke |
| **Research PRs** (#17–#21) | **done (docs only)** | Color decision: **Edit tab only** — no Color page |
| **Templates tab** | **stub** | Functional content **post–V1.2** (separate agent; not blocking trains B–G) |

---

## Version assignment table

| Version | Theme | Agent assignment | Solo / Group | Parallel with (if any) | Blocked by | Suggested branch |
|---------|--------|------------------|--------------|------------------------|------------|------------------|
| **Platform B-0** | Toolchain & CI smoke | **Agent-Platform** | Solo | **Agent-Release** (B-1.20-08 docs only) | — | `cursor/platform-inf-8a33` (exists) |
| **V1.0** | MVP shell + export | **Agent-UI-Shell** + **Agent-Editor-Wire** + **Agent-Rust-Export** (historical); **Agent-FE-Polish** for tail | Solo (each lane, sequenced) | Platform B-0-01 | B-0-01 | `cursor/ui-shell-8a33`, `cursor/editor-fe-wire-8a33`, `cursor/rust-media-d-8a33`, `cursor/fe-polish-e-8a33` |
| **V1.0 tail** | B-1.0-18, B-1.0-20, optional B-1.0-21 | **Agent-FE-Polish** | Solo | — | V1.0 merge | `cursor/fe-polish-e-8a33` or `cursor/v10-ship-gate-8a33` |
| **V1.1** | Source monitor & 3-point edit | **Agent-Editor-Core** (Lead) | Solo | **Agent-UI-Shell** (source column UI only, after 01 scaffold) | V1.0 ship | `cursor/v11-source-io-8a33` |
| **V1.2** | Projects `.oseproj` | **Agent-Schema** | Solo | **Agent-Platform** (none) · **Agent-Templates** (docs/schema stub only) | V1.1 | `cursor/v12-projects-8a33` |
| **V1.3** | Shortcuts & JKL | **Agent-Playback** | Solo | **Agent-Schema** (if only `shortcuts` module) | V1.2 | `cursor/v13-shortcuts-8a33` |
| **V1.4** | Zoom, snap, trim handles, **undo stack** | **Group-Timeline-C** — Lead: **Agent-Editor-Core**; W-B: timeline UI; W-C: thumbnails RS+FE | Group (2–3) | **Agent-Rust-Media** (thumbnail cache only) | V1.3 | `cursor/v14-timeline-ux-8a33` |
| **V1.5** | Lift / ripple delete | **Agent-Editor-Core** | Solo | — | **B-1.4-07** undo | `cursor/v15-delete-modes-8a33` |
| **V1.6** | Ripple trim tool | **Agent-Editor-Core** | Solo | — | V1.4 trim handles | `cursor/v16-ripple-trim-8a33` |
| **V1.7** | A1 + waveforms | **Group-Audio-D** — Lead: **Agent-Schema** (A1 model); W-B: waveform UI; W-C: **Agent-Rust-Media** peaks | Group | — | V1.0 base | `cursor/v17-audio-fundamentals-8a33` |
| **V1.8** | Gain, mute, meters | **Group-Audio-D** — Lead: **Agent-Inspector**; W-B: **Agent-Playback** (meters); W-C: export normalize RS | Group | — | V1.7 | `cursor/v18-audio-levels-8a33` |
| **V1.9** | Replace & ripple overwrite | **Agent-Editor-Core** | Solo | — | V1.1, V1.6 | `cursor/v19-replace-edit-8a33` |
| **V1.10** | Rolling / extend / split A-V | **Agent-Trim-Suite** | Solo | — | V1.6, V1.7 | `cursor/v110-rolling-split-8a33` |
| **V1.11** | Slip | **Agent-Trim-Suite** | Solo | — | V1.6 engine | `cursor/v111-slip-8a33` |
| **V1.12** | Slide | **Agent-Trim-Suite** | Solo | — | V1.11 patterns | `cursor/v112-slide-8a33` |
| **V1.13** | Sequence settings + inspector transform/video | **Group-Inspector-E** — Lead: **Agent-Schema** (sequence + clip video block); W-B: inspector UI; W-C: preview/export stubs | Group | **Agent-Rust-Media** (rotation metadata read) | V1.12 | `cursor/v113-sequence-inspector-8a33` |
| **V1.13 color** | **B-1.13-07** + RS color filter | **Agent-Color** | Solo | — | **After** Group-Inspector-E Lead merges clip video schema | `cursor/v113-color-edit-tab-8a33` |
| **V1.14** | **Transitions** (crossfade) | **Group-Transitions-F** — Lead: **Agent-Editor-Core** (dissolve model); W-B: **Agent-Transitions-UI**; W-C: **Agent-Rust-Media** (xfade/acrossfade) | Group | **Agent-Effects** (export chain docs only, no clip stack yet) | V1.13 sequence | `cursor/v114-transitions-8a33` |
| **V1.15** | Titles | **Group-Compositing-F** — Lead: **Agent-Schema** (text clip); W-B: T tool UI; W-C: drawtext RS | Group | — | V1.16-01 ideally first* | `cursor/v115-titles-8a33` |
| **V1.16** | V2 track | **Group-Compositing-F** — Lead: **Agent-Schema**; W-B: track headers; W-C: overlay export | Group | — | S9 compositing | `cursor/v116-v2-track-8a33` |
| **V1.17** | PiP | **Agent-Effects** + **Agent-Rust-Media** | Group (2) | — | V1.16, B-1.13-06 | `cursor/v117-pip-8a33` |
| **V1.18** | Speed / fit-to-fill | **Agent-Effects** (FE) + **Agent-Rust-Media** (setpts/atempo) | Group (2) | — | V1.13 rotation optional B-1.18-04 | `cursor/v118-speed-8a33` |
| **V1.19** | Markers & export range | **Agent-Editor-Core** (markers) + **Agent-Rust-Media** (range export) | Group (2) | — | V1.18 | `cursor/v119-markers-range-8a33` |
| **V1.20** | Ship polish | **Group-Release-G** — Lead: **Agent-Platform**; W-B: **Agent-FE-Polish** (undo depth, recovery); W-C: **Agent-Rust-Media** (HW encode) | Group | **Coordinator-Train-G** merge | V1.19, B-0-02 | `cursor/v120-ship-polish-8a33` |
| **Post-V1.2 templates** | Templates tab content | **Agent-Templates** | Solo | Any train after V1.2 schema | V1.2 B-1.2-01 | `cursor/templates-post-v12-8a33` |
| **Effects tab (fx badges)** | Beyond crossfade — filter stack UI | **Agent-Effects** | Solo | After V1.14 + V1.13 inspector live | V1.14, research `effects.md` | `cursor/effects-tab-v1-8a33` |

\*BUILDSET lists B-1.15-01 deps “V1.16 or V2” — **merge V1.16-01 before** or in same Lead PR as text clip type.

**PR trains (coordinator-only):**

| Train | Merge agent | Versions | Base → integration |
|-------|-------------|----------|-------------------|
| Train A | **Coordinator-Train-A** | V1.0 | feature branches → `cursor/clipcraft-mvp-8a33` |
| Train B | **Coordinator-Train-B** | V1.1–V1.3 | sequential version branches |
| Train C | **Coordinator-Train-C** | V1.4–V1.6 | |
| Train D | **Coordinator-Train-D** | V1.7–V1.10 | |
| Train E | **Coordinator-Train-E** | V1.11–V1.13 (+ **Agent-Color** solo immediately after E schema) | |
| Train F | **Coordinator-Train-F** | V1.14–V1.18 | |
| Train G | **Coordinator-Train-G** | V1.19–V1.20 | tag release; validate B-0-02 |

---

## Agent roster (~12 roles)

| Agent ID | Type | Owns BUILD IDs / scope | Hot files | Notes |
|----------|------|------------------------|-----------|--------|
| **Agent-Platform** | Solo | **B-0-01**, **B-0-02**, **B-1.20-01**, **B-1.20-08** | CI workflows, `tauri.conf.json`, bundle scripts | B-1.20-01 landed; B-0-02 completes on tagged release upload |
| **Agent-UI-Shell** | Solo | **B-1.0-01…B-1.0-10** (done); future layout for **B-1.1-01**, **B-1.2-03**, **B-1.2-07** | `App.tsx`, layout components, `tokens.css` | No `useEditor` logic |
| **Agent-Editor-Core** | Solo (exclusive) | **B-1.0-12…14** (done); **B-1.1-02…08**; **B-1.4-07**; **B-1.5-xx**; **B-1.6-xx**; **B-1.9-xx**; **B-1.10-xx**; **B-1.14-01**, **B-1.14-04**; **B-1.19-01**, **B-1.19-02** | `useEditor.ts`, timeline types, command stack | **Gatekeeper** for S3 |
| **Agent-Schema** | Solo / Group Lead | **B-1.2-01…06**; **B-1.7-01**; **B-1.13-01**; **B-1.15-01**; **B-1.16-01** | project JSON schema, clip extensions | Merges before Workers on same version |
| **Agent-Playback** | Solo | **B-1.0-13** (done); **B-1.3-01…03**; **B-1.8-03** | `ProgramMonitor`, transport hooks | Parallel with Schema if no shared edits |
| **Agent-Inspector** | Solo / W-B in groups | **B-1.0-06** (done); **B-1.8-01…02**; **B-1.13-06**, **B-1.13-08**; **B-1.15-04** | `InspectorPanel`, Edit/Video sections | Color sliders owned by **Agent-Color** |
| **Agent-Color** | Solo | **B-1.13-07** + RS `eq`/color filter chain | Inspector Edit tab only; `ffmpeg.rs` filter | **After** Agent-Schema clip video block; per [COLOR_GRADING_DECISION](./research/COLOR_GRADING_DECISION.md) — no Color page |
| **Agent-Timeline-UX** | Group W-B | **B-1.4-01…06**; **B-1.6-02**; **B-1.12-02** | timeline components, tools row | Lead remains **Agent-Editor-Core** for undo/snap/trim |
| **Agent-Trim-Suite** | Solo | **B-1.11-xx**; **B-1.12-01**; shares **B-1.10-xx** with Editor-Core (coordinate: Editor-Core lands first) | timeline tools, trim modes | Serialize with Editor-Core — same hot files |
| **Agent-Audio** | Group Lead / W-B | **B-1.7-02…05**; **B-1.8-01…02** | A1 row, inspector gain | Lead: Schema for **B-1.7-01** |
| **Agent-Rust-Media** | Solo / Group W-C | **B-1.0-15…17** (done); **B-1.4-05**; **B-1.7-06**; **B-1.8-04**; **B-1.14-02**; **B-1.15-03**; **B-1.16-04**; **B-1.17-03**; **B-1.18-03…04**; **B-1.19-03…04**; **B-1.20-02** | `ffmpeg.rs`, Tauri commands | Parallel when FE schema is frozen |
| **Agent-Transitions** | Group W-B / Lead UI | **B-1.14-03**; Transitions tab wiring | Inspector Transitions tab | Dissolve model: **Agent-Editor-Core** |
| **Agent-Effects** | Solo | **V1.13** opacity/blend export path; **V1.17–V1.18** filter ordering; **Effects tab** + fx badges (post-1.14 research) | `ffmpeg.rs` graph, inspector Effects | Spans **V1.13 / V1.14 / V1.18** — one owner for pipeline order |
| **Agent-Templates** | Solo | Templates tab (post–V1.0 stub); no BUILD IDs until product spec — align with `research/templates.md` | Media bin Templates tab | **After V1.2** project format |
| **Agent-FE-Polish** | Solo | **B-1.0-18**, **B-1.0-20**, **B-1.3-04…05**, **B-1.20-04…06** | dialogs, a11y, recovery | Avoid `useEditor` unless coordinated |
| **Coordinator-Trains** | Coordinator-only | Merge PR trains **A–G** | — | No feature commits |

**Named groups (max 3 agents):**

| Group | Lead | Worker B | Worker C |
|-------|------|----------|----------|
| **Group-Timeline-C** (V1.4) | Agent-Editor-Core | Agent-Timeline-UX | Agent-Rust-Media (thumbs) |
| **Group-Audio-D** (V1.7–V1.8) | Agent-Schema | Agent-Audio | Agent-Rust-Media |
| **Group-Inspector-E** (V1.13) | Agent-Schema | Agent-Inspector | Agent-Rust-Media |
| **Group-Transitions-F** (V1.14) | Agent-Editor-Core | Agent-Transitions | Agent-Rust-Media |
| **Group-Compositing-F** (V1.15–V1.16) | Agent-Schema | Agent-UI-Shell / Timeline | Agent-Rust-Media |
| **Group-Release-G** (V1.20) | Agent-Platform | Agent-FE-Polish | Agent-Rust-Media |

---

## Execution waves (merge order)

```text
Wave 0 — DONE (on cursor/clipcraft-mvp-8a33)
  ├── B-0-01 CI
  ├── V1.0 UI shell + editor wire + Rust export (trains: ui-shell, editor-fe-wire, rust-media-d, fe-polish)
  ├── Debug/fix backlog merges (export events, audio, CI tests, bundle script)
  ├── B-1.20-08 release workflow
  └── Research docs merged (color, transitions, blend, templates, effects) + COLOR_GRADING_DECISION

Wave 1 — NOW (close V1.0 gate + start Train B)
  ├── Agent-FE-Polish: B-1.0-18, B-1.0-20 (solo)
  ├── Agent-Platform: B-0-02 smoke artifact path (solo)
  └── Coordinator-Train-A: final V1.0 integration tag optional

Wave 2 — Train B (serialize editor-core)
  ├── Agent-Editor-Core: V1.1 (source I/O, insert/overwrite) — SOLO
  ├── Agent-Schema: V1.2 projects — SOLO
  └── Agent-Playback: V1.3 shortcuts/JKL — SOLO (after V1.2 or parallel if shortcuts module isolated)

Wave 3 — Train C
  ├── Group-Timeline-C: V1.4 (+ mandatory B-1.4-07 undo)
  ├── Agent-Editor-Core: V1.5 delete modes
  └── Agent-Editor-Core: V1.6 ripple trim

Wave 4 — Train D
  ├── Group-Audio-D: V1.7 → V1.8
  ├── Agent-Editor-Core: V1.9 replace
  └── Agent-Trim-Suite + Editor-Core coordination: V1.10

Wave 5 — Train E
  ├── Agent-Trim-Suite: V1.11 slip → V1.12 slide (serialize with Editor-Core)
  ├── Group-Inspector-E: V1.13 transform / video / sequence UI
  └── Agent-Color: B-1.13-07 + RS (solo, immediately after Schema lead)

Wave 6 — Train F
  ├── Group-Transitions-F: V1.14 transitions (explicit milestone)
  ├── Group-Compositing-F: V1.16 V2 then V1.15 titles (schema order)
  ├── Agent-Effects + Rust: V1.17 PiP, V1.18 speed
  └── Agent-Effects: Effects tab / fx badges when crossfade + inspector video live

Wave 7 — Train G + parallel product
  ├── Agent-Editor-Core + Rust: V1.19 markers/range
  ├── Group-Release-G: V1.20 polish + tagged release (B-0-02 complete)
  └── Agent-Templates: templates tab (post–V1.2, non-blocking)

Wave 8 — Post–V1.20 / V2 backlog
  └── LUTs, transition library, multicam — new BUILDSET-V2; not scheduled here
```

---

## Explicit placement (Sky-requested)

| Topic | Version / IDs | Agent | Notes |
|-------|---------------|--------|--------|
| **Transitions** | **V1.14** — B-1.14-01…04 | **Group-Transitions-F** (Lead: Editor-Core) | Crossfade only in V1.14; research in `docs/research/transitions.md`; enable Transitions tab |
| **Templates** | Post–**V1.2** (stub since V1.0) | **Agent-Templates** solo | Does not block trains B–G; needs `.oseproj` from B-1.2-01 |
| **Effects** (transform, opacity, blend, speed pipeline) | **V1.13** (B-1.13-06…08), **V1.14+** (fx badges), **V1.18** (speed RS) | **Agent-Effects** (+ Rust media) | Single pipeline-order owner; research `effects.md` / `blend-modes.md` |
| **Color grading** | **B-1.13-07** (V1.13) | **Agent-Color** solo | **Next solo after** Group-Inspector-E schema merge; Edit tab only — [COLOR_GRADING_DECISION](./research/COLOR_GRADING_DECISION.md) |

---

## Workstream → agent map (S1–S10)

| Stream | Primary agent(s) |
|--------|-------------------|
| S1 Platform | Agent-Platform |
| S2 UI shell | Agent-UI-Shell |
| S3 Editor model | Agent-Editor-Core, Agent-Schema |
| S4 Playback | Agent-Playback |
| S5 Persistence | Agent-Schema |
| S6 Export | Agent-Rust-Media, Agent-Effects |
| S7 Audio | Agent-Audio, Agent-Rust-Media |
| S8 Trim suite | Agent-Editor-Core, Agent-Trim-Suite |
| S9 Compositing | Agent-Schema, Group-Compositing-F, Group-Transitions-F |
| S10 UX polish | Agent-Timeline-UX, Agent-FE-Polish |

---

*Generated for coordinator handoff. Update when BUILDSET **Status** columns change.*