# Implementation research — RenderEdit Studio

**Branch:** `cursor/implementation-research-8a33` (alternate: `cursor/implementation-research-b-8a33`)  
**Baseline:** `origin/cursor/wave3-integration-8a33`  
**Status:** Engineering handoff from research (`docs/research/`) to BUILD IDs in `BUILDSET.md`  
**Audience:** Coordinator, Agent-Playback, Agent-Effects, Agent-Transitions, Group-Audio-D, export (S6)

These notes are **implementation plans**, not user docs. They cite current code paths, FFmpeg graphs, test gates, and known preview gaps.

---

## Index (8 topics)

| # | Doc | Owner | Summary |
|---|-----|-------|---------|
| 01 | [`01-fx-foundation.md`](./01-fx-foundation.md) | Parallel agent | Shared **video** FX platform: `effects[]` schema + params, `effectCatalog.ts` / Rust mirror, inspector stack UI, `segment_video_filter_chain` insertion, CI `ffmpeg -filters` gate. Prerequisite for Packs 1–3. |
| 02 | [`02-effects-pack-1.md`](./02-effects-pack-1.md) | Parallel agent | **Pack 1** fast wins: Gaussian Blur, Noise, Mosaic, Posterize, Crop + transition export parameterization (wipe/dip FFmpeg names). Maps to [`EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md) §7 Pack 1. |
| 03 | [`03-transitions-export.md`](./03-transitions-export.md) | Parallel agent | Extend shipped **cross dissolve** export: `transition_type` → `xfade=transition=`, per-type **audio planner** (dip ≠ `acrossfade`), BUILD **T-01–T-03**. |
| 04 | [`04-color-grading-export.md`](./04-color-grading-export.md) | Parallel agent | Edit-tab color → export parity audit, `eq` / `colorbalance` ordering, LUT deferral per [`COLOR_GRADING_DECISION.md`](../COLOR_GRADING_DECISION.md), preview CSS (`clipColorCssFilter`) vs `ffmpeg.rs`. |
| 05 | [`05-transition-preview.md`](./05-transition-preview.md) | **This PR** | Program monitor compositing today; **cross dissolve** RAF/CSS opacity between adjacent V1 clips; wipe `clip-path` prototype; limitations vs export `xfade`; **Preview approximate** chip UX. |
| 06 | [`06-blend-modes-export.md`](./06-blend-modes-export.md) | **This PR** | `ClipVideoSection` + `blend_mode` on wire; `composite_v2_overlays_on_base` uses **`overlay=` only**; FFmpeg **`blend`** vs `overlay=eval=blend`; curated multiply/screen/overlay on V2 chain; phases, tests, preview gap. |
| 07 | [`07-effects-pack-2.md`](./07-effects-pack-2.md) | **This PR** | Pack 2: motion tile, replicate, color emboss, edge feather, ramp — filters, preview feasibility, stack order; from [`EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md) tiers. |
| 08 | [`08-audio-pack-0.md`](./08-audio-pack-0.md) | **This PR** | **`a1Effects[]`** schema mirroring `clip.effects`; `oseproj` serialize; Inspector tab; `segment_audio_filter` + `a1_mix_audio_filter_chain` hooks; path to EQ/compressor/limiter (Pack B); optional Web Audio preview. |

---

## Dependency graph (suggested merge order)

```text
01 fx-foundation ──┬──► 02 effects-pack-1 ──► 07 effects-pack-2
                   │
03 transitions-export ──► 05 transition-preview
                   │
04 color-grading-export (parallel)
                   │
06 blend-modes-export (needs V2 composite; soft-depends 01 for shared catalog patterns)
                   │
08 audio-pack-0 ──► Package B/A audio FX (see AUDIO_EFFECTS_PACKAGES.md)
```

---

## Cross-cutting rules

1. **Export is truth** for shipped features; preview may show an **approximate** chip when parity is not yet guaranteed (see `05-transition-preview.md`, `06-blend-modes-export.md`).
2. **Bundled FFmpeg pin** (`B-1.20-01`) must list every filter name before merge; add Rust unit tests on filter **fragments** (pattern in `ffmpeg.rs` tests).
3. **Wave 3 save/export** trust is recommended before heavy authoring UX but is not a hard blocker for read-only catalog + export-only chips.

---

## Research sources

| Topic | Research doc |
|-------|----------------|
| Video effects & packs | [`EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md), [`effects.md`](../effects.md) |
| Transitions | [`TRANSITIONS_DIFFICULTY_ASSESSMENT.md`](../TRANSITIONS_DIFFICULTY_ASSESSMENT.md), [`transitions.md`](../transitions.md) |
| Blend modes | [`blend-modes.md`](../blend-modes.md) |
| Audio FX | [`AUDIO_EFFECTS_PACKAGES.md`](../AUDIO_EFFECTS_PACKAGES.md) |
| Schema | [`clipcraft/src/CLIP_SCHEMA.md`](../../../clipcraft/src/CLIP_SCHEMA.md) |