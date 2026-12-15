# Implementation research — RenderEdit Studio

**Branch:** `cursor/implementation-research-8a33` (alternate: `cursor/implementation-research-b-8a33`)  
**Baseline:** `origin/cursor/wave3-integration-8a33`  
**Status:** Engineering handoff from research (`docs/research/`) to BUILD IDs in `BUILDSET.md`  
**Audience:** Coordinator, Agent-Playback, Agent-Effects, Agent-Transitions, Group-Audio-D, export (S6)

These notes are **implementation plans**, not user docs. They cite current code paths, FFmpeg graphs, test gates, and known preview gaps.

---

## Index (8 topics)

| # | Doc | Status | Owner | Summary |
|---|-----|--------|-------|---------|
| 01 | [`01-post-mvp-se-gate.md`](./01-post-mvp-se-gate.md) | **Ready** | Coordinator | **Post-MVP-SE** gate checklist, Wave 0 **1c** MVP tag script, `FEATURES.md` / `BUILDSET.md` sync process. |
| 02 | [`02-post-mvp-fx-plus.md`](./02-post-mvp-fx-plus.md) | **Ready** | Agent-Effects | **Post-MVP-FX+**: sharpen/vignette catalog, `clipEffectsPreview.ts`, CSS preview parity with Pack 1 export. |
| 02b | [`02-post-mvp-fx-plus-preview-deep-dive.md`](./02-post-mvp-fx-plus-preview-deep-dive.md) | **Ready** | Agent-Effects / Playback | **FX stack program preview**: CSS vs canvas vs WebGL tiers, per-effect parity table, perf, phases, risks (Sky deep-dive). |
| 03 | [`03-transitions-pack-0.md`](./03-transitions-pack-0.md) | **Ready** | Agent-Transitions | Export plumbing: `transition_type` → `xfade=transition=`, dip vs `acrossfade` audio planner (**T-01–T-03**). |
| 04 | [`04-transitions-pack-1.md`](./04-transitions-pack-1.md) | **Ready** | Agent-Transitions | Transition catalog UI: wipe/dip/iris picker mirroring effects UX; timeline labels. |
| 05 | [`05-transition-preview.md`](./05-transition-preview.md) | **Ready** | Agent-Playback | Program monitor compositing today; **cross dissolve** RAF/CSS opacity between adjacent V1 clips; wipe `clip-path` prototype; limitations vs export `xfade`; **Preview approximate** chip UX. |
| 06 | [`06-blend-modes-export.md`](./06-blend-modes-export.md) | **Ready** | Agent-Effects | `ClipVideoSection` + `blend_mode` on wire; `composite_v2_overlays_on_base` uses **`overlay=` only**; FFmpeg **`blend`** vs `overlay=eval=blend`; curated multiply/screen/overlay on V2 chain; phases, tests, preview gap. |
| 07 | [`07-effects-pack-2.md`](./07-effects-pack-2.md) | **Ready** | Agent-Effects | Pack 2: motion tile, replicate, color emboss, edge feather, ramp — filters, preview feasibility, stack order. |
| 08 | [`08-audio-pack-0.md`](./08-audio-pack-0.md) | **Ready** | Group-Audio-D | **`a1Effects[]`** schema mirroring `clip.effects`; `oseproj` serialize; Inspector tab; `segment_audio_filter` + `a1_mix_audio_filter_chain` hooks; path to EQ/compressor/limiter (Pack B). |

---

## Dependency graph (suggested merge order)

```text
01 post-mvp-se-gate (coordination; parallel)

02 post-mvp-fx-plus ──► 07 effects-pack-2

03 transitions-pack-0 ──► 04 transitions-pack-1 ──► 05 transition-preview

06 blend-modes-export (needs V2 composite; soft-depends 02 for preview tier patterns)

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