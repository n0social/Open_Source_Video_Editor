# RenderEdit Studio build queue (coordinator)

**Product:** RenderEdit Studio (rebrand — see [`RENDEREDIT_REBRAND.md`](./RENDEREDIT_REBRAND.md))  
**Integration branch:** `cursor/clipcraft-mvp-8a33`  
**Assignments:** [`BUILD_AGENT_ASSIGNMENTS.md`](./BUILD_AGENT_ASSIGNMENTS.md) · **Tasks:** [`BUILDSET.md`](./BUILDSET.md)

Track ordered work for Train A close-out and Wave 1+. Update checkboxes when a step lands on the integration branch (or when merged via PR).

---

## Ordered steps

### Wave 0 — landed on integration

- [x] **B-0-01** CI toolchain (`rust-toolchain.toml`, `npm run build`, `cargo check`)
- [x] **V1.0 core** UI shell, editor wire, Rust export (trains ui-shell, editor-fe-wire, rust-media-d, fe-polish)
- [x] Debug/fix backlog (export events, audio, CI tests, bundle script)
- [x] **B-1.20-08** release workflow
- [x] Research docs merged (color, transitions, blend, templates, effects)

### Wave 1 — close V1.0 gate (NOW)

- [x] **Pre-0** Merge PR #23 — `docs/BUILD_AGENT_ASSIGNMENTS.md` into `cursor/clipcraft-mvp-8a33`
- [x] **1a** **B-1.0-18** Import / Export dialogs + quality in UI (`cursor/v10-ship-gate-8a33`)
- [x] **1a** **B-1.0-20** Mark V1.0 boxes in `FEATURES.md`
- [x] **1b** **B-0-02** Linux `tauri build` smoke + optional release artifact (`cursor/v10-release-smoke-8a33`)
- [x] **1c-gate** Timeline-edit gate: bin preview only; trim/inspector/timeline slice require timeline selection (`cursor/timeline-edit-gate-8a33`)
- [ ] **1c** **Coordinator-Train-A** optional V1.0 integration tag / ship note

### Wave 2 — Train B (serialize editor-core)

- [x] **V1.1** Source monitor scaffold (B-1.1-01) — **Agent-Editor-Core** (`cursor/v11-source-io-8a33`, **#35** re-land; base was `afa49a3` without monitor)
- [x] **V1.1** Three-point editing (insert/overwrite, subclip, bin drag B-1.1-05–08) — **#32** `cursor/v11-io-insert-overwrite-8a33`
- [x] **V1.2** Projects `.oseproj` (B-1.2-01) — **Agent-Schema** **#34** `cursor/v12-projects-8a33`
- [x] **Rebrand + welcome + `.prj`** — RenderEdit Studio, launch welcome hub, `.prj` save/open (legacy `.oseproj` read) — `cursor/renderedit-welcome-prj-8a33`
- [x] **V1.3** Shortcuts & JKL — **Agent-Playback** (`cursor/v13-shortcuts-8a33`)
- [x] **Pre-V1.4** UI stub chrome (tabs + inspector placeholders) — **#39** `cursor/ui-stubs-polish-8a33`

### Wave 3 — Train C

- [x] **V1.4** Zoom, snap, trim handles, undo stack — **Group-Timeline-C** (`cursor/v14-timeline-ux-8a33`, **#40**)
- [x] **V1.5** Lift / ripple delete — **Agent-Editor-Core** (`cursor/v15-delete-modes-8a33`, **#41**)
- [x] **V1.6** Ripple trim tool — **Agent-Editor-Core** (`cursor/v16-ripple-trim-8a33`, **#42**)

### Wave 4 — Train D

- [x] **V1.7** A1 + waveforms — **Group-Audio-D** (`cursor/v17-audio-a1-8a33`)
- [x] **V1.8** Gain, mute, meters — **Group-Audio-D** (**#44** → mvp)
- [x] **V1.9** Replace & ripple overwrite — **Agent-Editor-Core** (**#46** → mvp)
- [x] **V1.10** Rolling / extend / split A-V — **Agent-Trim-Suite** (**#47** → mvp)

### Wave 5 — Train E

- [x] **V1.11** Slip — **Agent-Trim-Suite**
- [x] **V1.12** Slide — **Agent-Trim-Suite**
- [x] **V1.13** Sequence settings + inspector transform/video — **Group-Inspector-E**
- [x] **B-1.13-07** Color (Edit tab only) — **Agent-Color** (after schema lead)

### Wave 6 — Train F

- [x] **V1.14** Transitions (crossfade) — **Group-Transitions-F**
- [x] **V1.16** V2 track — **Group-Compositing-F** (`cursor/v116-v2-track-8a33`)
- [x] **V1.15** titles — **Group-Compositing-F** (`cursor/v115-titles-8a33`, stacks on V1.16)
- [x] **V1.17** PiP — **Agent-Effects** + Rust (`cursor/v117-pip-8a33`, **#55**)
- [x] **V1.18** speed — **Agent-Effects** + Rust (`cursor/v118-speed-8a33`)
- [x] Effects tab / fx badges — **Pack 1** (`cursor/effects-pack1-8a33`) — blur, noise, mosaic, posterize, crop

### Wave 7 — Train G + parallel

- [x] **V1.19** Markers & export range
- [x] **V1.20** Ship polish (`214e8ec` on mvp; tagged release / **B-0-02** installer upload still coordinator **1c**)
- ~~**Agent-Templates** templates tab content~~ — **cancelled** (out of scope; tab removed 2026-12-14)

### Wave 8 — Post-MVP (serialize; Sky one-by-one)

Recommended order: **Save/Export UX → Effects** (rationale in roadmap doc).

- [ ] **Post-MVP-SE** Deep save / export UX — [`FEATURE_ROADMAP_POST_MVP.md`](./FEATURE_ROADMAP_POST_MVP.md) §3 · [`SAVE_EXPORT_SYSTEM.md`](./SAVE_EXPORT_SYSTEM.md) · Wave 1 (#65) + Wave 2 (#66) merged; **Wave 3 integration** (`cursor/wave3-integration-8a33` → **`cursor/clipcraft-mvp-8a33`**, tip `e426eca`+) landed on MVP train for test builds (#71–#73 + save-before-export, stale export range, relink batch, offline media, recovery/export, autosave interval; preview/effects/settings polish, RenderEdit Studio CI/release workflow names)
- [x] **Post-MVP-FX** Effects Pack 1 (stack UI + export) — `cursor/effects-pack1-8a33` · §1 · [`research/effects.md`](./research/effects.md)
- [x] **Post-MVP-FX+** Preview parity + expanded catalog — `cursor/post-mvp-fx-plus-8a33` · §1
- ~~**Post-MVP-TPL** Templates tab~~ — **cancelled** (out of scope; see roadmap §2)

---

## Completion table (Wave 1 focus)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| Pre-0 | docs assignments | #23 merged | done |
| 1a | B-1.0-18, B-1.0-20 | `cursor/v10-ship-gate-8a33` | done (#24 merged) |
| 1b | B-0-02 | `cursor/v10-release-smoke-8a33` | done (#25 → `a6bc601` on mvp) |
| 1c | Train A tag | coordinator | queued (next) |

## Train B merge train (2026-12-14, mvp `b3375fc`)

| Order | PR | Topic | Status |
|-------|-----|--------|--------|
| 1 | **#33** | import fix + React logo | merged |
| 2 | **#35** | V1.1 source monitor re-land | merged |
| 3 | **#31** | Edit-tab color (B-1.13-07) | merged |
| 4 | **#32** | V1.1 I/O insert/overwrite | PR closed (no merge); commits on mvp `1ce19b2` |
| 5 | **#34** | V1.2 `.oseproj` projects | PR closed (no merge); commits on mvp `85bb5d9`–`a34519c` |
| 6 | **#30** | walkthrough video index (docs) | PR closed; doc on mvp `3e10ec4` |

Feature branches `cursor/v11-io-insert-overwrite-8a33` and `cursor/v12-projects-8a33` rebased to mvp tip (no unique commits).

## V1.4 timeline UX (Train C)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.4 | B-1.4-01…07 | `cursor/v14-timeline-ux-8a33` | done (**#40** → mvp `bfcbee3`) |

## V1.5 delete modes (Train C)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.5 | B-1.5-01…04 | `cursor/v15-delete-modes-8a33` | done (**#41** → mvp `35e5104`) |

## V1.6 ripple trim (Train C)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.6 | B-1.6-01…03 | `cursor/v16-ripple-trim-8a33` | done (**#42** → mvp `a174245`) |

## V1.7 audio fundamentals (Train D)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.7 | B-1.7-01…06 | `cursor/v17-audio-a1-8a33` | done (**#43** → mvp `5140f51`) |

## V1.8 audio levels (Train D)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.8 | B-1.8-01…04 | `cursor/v18-audio-levels-8a33` | done (**#44** → mvp `6f47180`) |
| Debug | pre-V1.8 pass | `cursor/debug-pass-8a33` | done (**#45** → mvp `7b75949`) |

## V1.9 replace & ripple overwrite (Train D / Editor-Core)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.9 | B-1.9-01…03 | `cursor/v19-replace-overwrite-8a33` | done (**#46** → mvp `13c1dde`) |

## V1.10 rolling / extend / split A-V (Train D / Trim-Suite)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.10 | B-1.10-01…03 | `cursor/v110-trim-suite-8a33` | done (**#47** → mvp `490970f`) |

## V1.11 slip edit (Train E / Trim-Suite)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.11 | B-1.11-01…02 | `cursor/v11-slip-8a33` | done (**#49** → mvp `3ce9eb6`) |
| Button pass | export guard (gaps-only) | **#48** → mvp `944b324` | done (see `docs/debug/BUTTON_PASS_2026-12-14.md`) |

## V1.12 slide edit (Train E / Trim-Suite)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.12 | B-1.12-01…02 | `cursor/v112-slide-8a33` | done (**#50** → mvp `a978c2e`) |

## V1.13 sequence + inspector (Train E / Group-Inspector-E)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.13 | B-1.13-01…06, B-1.13-08 (+ B-1.13-04/05) | `cursor/v113-sequence-inspector-8a33` | done (**#51** → mvp `66d779b`) |

## V1.14 transitions (Train F / Group-Transitions-F)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.14 | B-1.14-01…04 | `cursor/v114-transitions-8a33` | done (**#52** → mvp `0e6955f`) |

## V1.16 V2 track (Train F / Group-Compositing-F)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.16 | B-1.16-01…04 | `cursor/v116-v2-track-8a33` | done (**#53** → mvp `b1aa7fe`) |

## V1.15 titles (Train F / Group-Compositing-F)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.15 | B-1.15-01…04 | `cursor/v115-titles-8a33` | done (**#54** → mvp `6c0206d`) |

## V1.17 PiP (Train F / Agent-Effects)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.17 | B-1.17-01…03 | `cursor/v117-pip-8a33` | done (**#55** → mvp `4d28b9d`) |

## V1.18 speed & duration (Train F / Agent-Effects)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.18 | B-1.18-01…04 | `cursor/v118-speed-8a33` | done (**#56** → mvp `52f0680`) |

## Post–V1.18 integration (2026-12-14, parallel PRs → mvp `252022a`)

| Step | PR | Branch | Status |
|------|-----|--------|--------|
| Traditional A1 waveforms (min/max envelope) | **#57** | `cursor/waveform-traditional-8a33` | done (**#57** → mvp `64a7591`; `docs/debug/WAVEFORM_TRADITIONAL_2026-12-14.md`) |
| A1 export mix + Edit tab inspector (**D-14-01**) | **#58** | `cursor/a1-export-edit-mix-8a33` | done (**#58** → mvp `252022a`; `docs/debug/A1_EXPORT_EDIT_MIX_REPORT.md`) |

CI: **build-and-check** + **linux-tauri-smoke** green on rebased heads (`1195e66`, `f9df11c`).

## V1.19 markers & export range (Train G)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.19 | B-1.19-01…04 | `cursor/v119-markers-8a33` | done (**#62** → mvp `ea60c27`) |

## RenderEdit rebrand + walkthrough (2026-12-14, parallel → mvp)

| Order | PR | Topic | Status |
|-------|-----|--------|--------|
| 1 | **#59** | walkthrough / debug videos index | merged → mvp `f6554bb` |
| 2 | **#60** | RenderEdit rebrand, welcome, `.prj` | merged → mvp `6e60eec` |
| 3 | **#61** | welcome logo + Envato title | merged → mvp `0acf610` |
| 4 | **#62** | V1.19 markers / export range | merged → mvp `ea60c27` |

## V1.20 ship polish (Train G)

| Step | BUILD IDs / PR | Branch | Status |
|------|----------------|--------|--------|
| V1.20 | B-1.20 ship docs, version, UI polish | `cursor/v120-ship-polish-8a33` | done (fast-forward → mvp `214e8ec`; PR **#63** not opened — merged via integration push) |

## Pre–V1.4 polish (2026-12-14, mvp `f1d3375`)

| Order | PR | Topic | Status |
|-------|-----|--------|--------|
| 1 | **#39** | UI stub chrome (tabs + inspector placeholders) | merged |

---

*Update this file when integration merges land; keep in sync with BUILDSET **Status** column.*