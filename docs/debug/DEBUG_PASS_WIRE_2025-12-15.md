# Debug + wire pass — 2025-12-15

**Branch:** `cursor/debug-wire-pass-8a33`  
**Base:** `cursor/clipcraft-mvp-8a33` (integration at `b9d50fd` / merge stack through `78de9f3`)  
**Agents:** post-parity integration (transition preview, blend export #95, audio pack 0, docs #94)

## Branch collection

| Source | Remote | Integrated |
|--------|--------|------------|
| `cursor/transition-preview-8a33` | not on origin (local / agent) | UI + `transitionPreview.ts` via cherry-pick `6af417e` |
| `cursor/blend-modes-export-8a33` (#95) | yes | merged in `9d5d19b` |
| `cursor/audio-pack-0-8a33` | not pushed | schema + tab + export hooks (cherry-pick + wire commit) |
| `cursor/features-checkbox-sync-8a33` (#94) | yes | merged in `78de9f3` |

Note: requested base pin `f2ed50b` is not in this repo; `origin/cursor/clipcraft-mvp-8a33` is `b9d50fd` after #93 transitions merge.

## Debug pass

| Check | Result |
|-------|--------|
| `npm ci && npm run build` | **PASS** (after wire completion) |
| `cargo test` (src-tauri) | **PASS** (32 tests) |
| TODO/FIXME/console.error scan (changed TS/Rust) | No new TODO/FIXME in parity paths; existing `console.error` only in `AppErrorBoundary` |
| `transitionCatalog` vs duplicate `TransitionType` | Single source: `lib/transitionCatalog.ts`; Rust uses string wire + `xfade_transition_keyword` |
| Broken imports | Fixed: `a1AudioEffects.ts`, `A1AudioEffectStub` export, `.prj` + export `a1_effects` |

## Wire pass (static trace)

| Feature | UI → persistence → export | Status |
|---------|---------------------------|--------|
| Transitions catalog | Inspector Transitions tab → `transitions[]` in `.prj` → `transition_type` → `xfade=transition=` keyword | **Wired** |
| Transition program preview | `transitionPreviewAtTime` → `ProgramMonitor` dual-layer CSS | **Wired** (approx badge for non-dissolve) |
| FX preview (video) | `clip.effects` → program CSS filters | **Wired** (pre-existing on mvp) |
| Blend modes V2 | `ClipVideoSection` → `blend_mode` → `blend_mode_to_ffmpeg_blend` / overlay | **Wired** (#95) |
| Audio Pack 0 | Audio FX tab → `a1Effects` on V1/A1 → `.prj` → export `a1_effects[]` → `highpass` / `acompressor` | **Wired** (preview export-only) |
| Settings / FAQ / save-export Tauri | Settings dialog, FAQ blob, save/export guards | **Unchanged — Tauri paths intact** |

## Remaining partial / follow-ups

- Audio FX **program preview** (Web Audio graph) not in Pack 0 — export is source of truth.
- `cursor/transition-preview-8a33` never pushed to origin; preview landed on integration branch only.
- Detached V1 bed: audio effects on V1 clip apply to linked bed export; detached bed uses A1 row stack.

## Commands

```bash
cd clipcraft && npm ci && npm run build
cd clipcraft/src-tauri && cargo test
```