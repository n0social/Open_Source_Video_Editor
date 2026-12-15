# Implementation research — RenderEdit Studio

**Branch:** `cursor/implementation-research-8a33` (alternate: `cursor/implementation-research-b-8a33`)  
**Baseline:** `origin/cursor/wave3-integration-8a33`  
**Status:** Engineering handoff from research (`docs/research/`) to BUILD IDs in `BUILDSET.md` / `BUILD_QUEUE.md`  
**Audience:** Coordinator, Agent-Playback, Agent-Effects, Agent-Transitions, Group-Audio-D, export (S6)

These notes are **implementation plans**, not user docs. They cite current code paths, FFmpeg graphs, test gates, and known preview gaps.

---

## Index (8 topics)

| # | Doc | Owner | Summary |
|---|-----|-------|---------|
| 01 | [`01-post-mvp-se-gate.md`](./01-post-mvp-se-gate.md) | Parallel agent | **Post-MVP-SE** coordinator gate: save/export UX acceptance vs `FEATURE_ROADMAP_POST_MVP` §3, `SAVE_EXPORT_SYSTEM`, wave-3 merge checklist — verification, no feature code. |
| 02 | [`02-post-mvp-fx-plus.md`](./02-post-mvp-fx-plus.md) | Parallel agent | **Post-MVP-FX+** after Pack 1: program-monitor preview parity for stacked video FX, sharpen/vignette follow-ons; cites `effectCatalog.ts` and `InspectorEffectsStack`. |
| 03 | [`03-transitions-pack-0.md`](./03-transitions-pack-0.md) | Parallel agent | **Transitions Pack 0:** wire `transition_type` through export, generalize `merge_pair_with_xfade`, per-family **audio planner** (crossfade vs dip). |
| 04 | [`04-transitions-pack-1.md`](./04-transitions-pack-1.md) | Parallel agent | **Transitions Pack 1:** inspector/timeline type picker — wipe, dip to black, iris; depends on Pack 0. |
| 05 | [`05-transition-preview.md`](./05-transition-preview.md) | Wave 8 agent B | Program monitor compositing; **cross dissolve** dual-video RAF/CSS opacity; wipe **`clip-path`** prototype; limits vs export `xfade`; **Preview approximate** chip UX. |
| 06 | [`06-blend-modes-export.md`](./06-blend-modes-export.md) | Wave 8 agent B | `blend_mode` on wire vs `overlay=` only in `composite_v2_overlays_on_base`; FFmpeg **`blend`** for multiply/screen/overlay; phases, tests, preview gap. |
| 07 | [`07-effects-pack-2.md`](./07-effects-pack-2.md) | Wave 8 agent B | Pack 2 effects: motion tile, replicate, color emboss, edge feather, ramp — filters, preview tiers, stack order ([`EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md)). |
| 08 | [`08-audio-pack-0.md`](./08-audio-pack-0.md) | Wave 8 agent B | **`a1Effects[]`** foundation: schema, `oseproj`, Audio Effects tab, `segment_audio_filter` / `a1_mix` hooks; path to EQ/compressor/limiter. |

---

## Dependency graph (suggested merge order)

```text
01 post-mvp-se-gate (coordination)
02 post-mvp-fx-plus ──► 07 effects-pack-2
03 transitions-pack-0 ──► 04 transitions-pack-1 ──► 05 transition-preview
06 blend-modes-export (parallel; needs V2 composite shipped)
08 audio-pack-0 ──► AUDIO_EFFECTS_PACKAGES B/A
```

---

## Cross-cutting rules

1. **Export is truth** for shipped features; preview may show a **Preview approximate** chip when parity is not guaranteed (`05`, `06`).
2. **Bundled FFmpeg pin** (`B-1.20-01`) must list every filter name before merge; Rust unit tests on filter fragments (`ffmpeg.rs` tests).
3. **Post-MVP-SE** (01) is recommended before heavy authoring UX; not a hard blocker for export-only chips.

---

## Research sources

| Topic | Research doc |
|-------|----------------|
| Video effects & packs | [`EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md), [`effects.md`](../effects.md) |
| Transitions | [`TRANSITIONS_DIFFICULTY_ASSESSMENT.md`](../TRANSITIONS_DIFFICULTY_ASSESSMENT.md), [`transitions.md`](../transitions.md) |
| Blend modes | [`blend-modes.md`](../blend-modes.md) |
| Audio FX | [`AUDIO_EFFECTS_PACKAGES.md`](../AUDIO_EFFECTS_PACKAGES.md) |
| Schema | [`clipcraft/src/CLIP_SCHEMA.md`](../../../clipcraft/src/CLIP_SCHEMA.md) |