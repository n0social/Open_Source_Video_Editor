# 03 — Transitions Pack 0 (export plumbing)

**Goal:** Route `transition_type` from project → export DTO → Rust merge so video is not always `xfade=transition=fade`; introduce **audio policy families** (crossfade vs dip) before new timeline types ship in Pack 1.  
**Assessments:** [`../TRANSITIONS_DIFFICULTY_ASSESSMENT.md`](../TRANSITIONS_DIFFICULTY_ASSESSMENT.md) (T-01…T-03, Pack 0) · [`../transitions.md`](../transitions.md) §4

---

## Current behavior

### Timeline model

| Piece | Path | Notes |
|-------|------|-------|
| Types & defaults | `clipcraft/src/types.ts` (transition type), `clipcraft/src/oseproj.ts` | `type: "crossDissolve"`; 12-frame default in `transitions.ts` |
| Layout / export list | `clipcraft/src/lib/transitions.ts` | `buildV1TimelineLayout`, `exportableTransitions`, overlap math |
| Inspector | `clipcraft/src/components/inspector/InspectorTransitionsTab.tsx` | Duration UI; type fixed to cross dissolve |

### Export wire (hardcoded today)

| Piece | Path | Issue |
|-------|------|-------|
| Wire type | `clipcraft/src/clip-schema.ts` → `ExportTransitionWire` | `transition_type: "crossDissolve"` only literal |
| Builder | `clipcraft/src/lib/tauri.ts` | Maps every transition to `transition_type: "crossDissolve"` regardless of timeline |
| Rust DTO | `clipcraft/src-tauri/src/ffmpeg.rs` → `ExportTransition` | `transition_type: String` field present |
| Merge | `merge_pair_with_xfade` | **Ignores** `transition_type`; always `xfade=transition=fade` + `acrossfade` audio |

### Export orchestration

| Piece | Path |
|-------|------|
| Segment loop | `export_timeline` in `ffmpeg.rs` |
| Transition lookup | `find_export_transition(transitions, prev_clip_id, clip_id)` |
| Merge call | `merge_pair_with_xfade(&left, &seg_path, &next_out, t.duration_secs, &quality)` — **no type arg** |

Offset math (unchanged in Pack 0): `offset = left_duration - transition_secs`; fail if transition longer than leading segment.

---

## Pack 0 deliverables

1. **TS enum** — extend `TimelineTransition.type` beyond `crossDissolve` only if needed for forward compat; minimum: keep cross dissolve + add internal mapping table for future types (Pack 1 adds user-visible types).
2. **Wire** — `ExportTransitionWire.transition_type` union matches TS enum; `tauri.ts` passes `t.type` through.
3. **Rust map** — `transition_type_to_xfade_name(&str) -> Result<&str, String>` with allowed set validated against bundled FFmpeg.
4. **`merge_pair_with_xfade` signature** — add `transition_name: &str` (or full `ExportTransition` ref); substitute into filter format string.
5. **Audio planner** — branch on **family**:
   - **Crossfade family** (`fade`, wipes, `circleopen`, etc.): keep existing `acrossfade` graph.
   - **Dip family** (`fadeblack`, `fadewhite`): separate function `merge_pair_with_dip_audio` or conditional tail — `afade=t=out` on left tail, `afade=t=in` on right head, optional silence pad; **do not** use `acrossfade` alone for dips.
6. **CI golden tests** — unit tests assert full `filter_complex` substrings per type (no FFmpeg exec required) or snapshot the built filter string.

**UI:** Pack 0 may ship with **no** new picker — only plumbing + tests so Pack 1 cannot regress to “always fade”.

---

## Rust: enum → xfade keyword map

Implement in `ffmpeg.rs` (or small `transitions_export.rs` module if file size warrants).

| TS / wire `transition_type` | FFmpeg `xfade` `transition=` | Audio family |
|----------------------------|------------------------------|--------------|
| `crossDissolve` | `fade` | crossfade (`acrossfade`) |
| `dipToBlack` | `fadeblack` | dip (afade chains) — Pack 1 UI |
| `wipeLeft` | `wipeleft` | crossfade |
| `wipeRight` | `wiperight` | crossfade |
| `wipeUp` | `wipeup` | crossfade |
| `wipeDown` | `wipedown` | crossfade |
| `irisOpen` | `circleopen` | crossfade |
| `irisClose` | `circleclose` | crossfade |

Unknown type → export error with user-facing message (fail closed).

**Validation:** On startup or test, run bundled `ffmpeg -filters` grep for `xfade` transition names (pattern already recommended in [`FFMPEG.md`](../../FFMPEG.md)).

---

## Dip audio: afade vs acrossfade

Today (`merge_pair_with_xfade`): all types would get `acrossfade=d=…:c1=tri:c2=tri` when audio present.

For **dip to black** (video `fadeblack`):

| Approach | Behavior | Fit |
|----------|----------|-----|
| **acrossfade only** | Continuous blend A→B under black video | **Wrong** — audio bleeds while picture is black |
| **afade out + afade in** | Tail of A fades out over `d`; head of B fades in over `d`; overlap window may use `amix` with weights or sequential fades centered on cut | **Preferred** per [`transitions.md`](../transitions.md) |
| **Silence gap** | Insert `anullsrc` bridge | Harsh; optional middle hold for “dip hold” param (defer) |

**Segment offset math:** Video `xfade` offset unchanged. Audio graph must use the **same** `transition_secs` and probe durations from `probe_media` on left/right segments (same as today’s inputs to merge).

**Missing audio sides:** Preserve today’s `anullsrc` / `apad` padding patterns from `merge_pair_with_xfade`; only replace the middle crossfade block when family == dip.

---

## Segment offset math (reference)

Document for implementers (no code):

- Left segment duration = probed encoded segment length (includes that clip’s effects).
- `offset = left_duration - transition_duration` (clamped ≥ 0).
- If `offset < 0.01`, error — transition longer than leading clip.
- Short transitions (`≤ 0.05` s) → `hard_concat_two` (existing branch).

Pack 1 wipes/iris use **same** offset; only `transition=` changes.

---

## TypeScript changes (minimal)

| File | Change |
|------|--------|
| `types.ts` | Widen `TimelineTransition['type']` union |
| `oseproj.ts` | Deserialize unknown type as `crossDissolve` or disabled transition + banner |
| `clip-schema.ts` | `ExportTransitionWire.transition_type` union |
| `tauri.ts` | `transition_type: t.type` in map |
| `transitions.ts` | Optional helper `transitionExportFamily(type)` for docs/tests |

---

## CI golden tests for filter strings

Add under `ffmpeg.rs` tests module:

| Test case | Assert |
|-----------|--------|
| `crossDissolve` | `transition=fade`, `acrossfade` present |
| `wipeLeft` | `transition=wipeleft`, still `acrossfade` |
| `dipToBlack` | `transition=fadeblack`, **no** bare acrossfade-only graph OR asserts `afade` tokens |
| Invalid type | `merge` returns Err |

Optional integration test: export two-frame segments with mocked paths skipped — keep unit-level string tests fast.

Mirror approach from existing effect tests (`clip_effects_filter_fragment` assertions).

---

## PR scope

| ID | Scope |
|----|-------|
| **T-01** | TS enum + wire passthrough |
| **T-02** | Rust map + `merge_pair_with_xfade(..., name)` |
| **T-03** | Dip audio branch + golden tests |
| **DOC** | `CLIP_SCHEMA.md` transition export §; assessment cross-links |

**Branch naming:** `cursor/transitions-pack0-8a33` off `cursor/clipcraft-mvp-8a33`.

**Do not** mark Pack 1 BUILD_QUEUE rows complete in this PR.

---

## Risks

| Risk | Mitigation |
|------|------------|
| `transition_type` still ignored in one code path | Single merge entry point; test per enum variant |
| Dip audio sounds like dissolve | T-03 golden tests + manual A/B export |
| FFmpeg rename (`dissolve` vs `fade`) | Pin bundled binary; map in one function |
| V2 / overlay cuts | Pack 0 stays V1 adjacent pairs only ([`transitions.md`](../transitions.md) §8) |
| Hardcoded `tauri.ts` | Grep `crossDissolve` string in repo before merge |

---

## File path index

| Layer | Paths |
|-------|-------|
| Timeline | `lib/transitions.ts`, `types.ts`, `oseproj.ts` |
| UI (unchanged Pack 0) | `InspectorTransitionsTab.tsx`, `TimelineChrome.tsx` |
| Export FE | `lib/tauri.ts`, `clip-schema.ts`, `exportBuild.ts` |
| Export RS | `ffmpeg.rs` (`merge_pair_with_xfade`, `export_timeline`, `ExportTransition`) |
| Docs | `CLIP_SCHEMA.md`, `FEATURES.md` V1.14+, research assessments |