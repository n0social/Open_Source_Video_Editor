# 02 — Post-MVP-FX+ (preview parity + sharpen / vignette)

**Queue row:** [`BUILD_QUEUE.md`](../../BUILD_QUEUE.md) **Post-MVP-FX+**  
**Depends on:** **Post-MVP-FX** (Pack 1 — `cursor/effects-pack1-8a33`, marked done on queue)  
**Assessments:** [`../EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md) · [`../effects.md`](../effects.md) · [`../../FEATURE_ROADMAP_POST_MVP.md`](../../FEATURE_ROADMAP_POST_MVP.md) §1

---

## Current state (Pack 1 shipped)

### UI

| Piece | Path | Role |
|-------|------|------|
| Effects tab shell | `clipcraft/src/components/inspector/InspectorEffectsTab.tsx` | Speed section + stack |
| Stack UI | `clipcraft/src/components/inspector/InspectorEffectsStack.tsx` | Add/remove/reorder/toggle; param rows from catalog |
| FX badge | `clipcraft/src/components/layout/TimelineChrome.tsx` | Uses `clipEffects.ts` helpers |
| Catalog | `clipcraft/src/lib/effectCatalog.ts` | Kinds: `gblur`, `noise`, `pixelize`, `posterize`, `crop`; max depth `EFFECT_STACK_MAX` (5) |
| Normalization | `clipcraft/src/lib/clipEffects.ts` | IDs, param clamp, badge helpers |
| Program monitor | `clipcraft/src/components/layout/ProgramMonitor.tsx` | **Color** via `clipColorCssFilter`; **transform** via `clipTransformPreviewStyle`; **no** effects CSS yet |

### Schema / persistence

| Piece | Path | Role |
|-------|------|------|
| Clip effect stub | `clipcraft/src/clip-schema.ts` | `ClipEffectStub` + export param wire (`sigma`, `block_size`, crop percents, etc.) |
| Project load/save | `clipcraft/src/oseproj.ts` | Normalizes `effects[]` via `normalizeClipEffects` |

### Export wire

| Piece | Path | Role |
|-------|------|------|
| Build clips | `clipcraft/src/lib/exportBuild.ts` | `timelineClipToExportWire` per segment |
| Tauri invoke | `clipcraft/src/lib/tauri.ts` | Passes clip payloads to `export_project` |

### Rust / FFmpeg

| Piece | Path | Role |
|-------|------|------|
| Segment chain | `clipcraft/src-tauri/src/ffmpeg.rs` → `segment_video_filter_chain` | Order: speed → transform/color/opacity → **`clip_effects_filter_fragment`** |
| Overlay chain | Same file → `overlay_segment_video_filter_chain` | Same effect fragment after color |
| Per-kind fragments | `single_effect_filter_fragment` | Maps Pack 1 kinds to `gblur`, `noise`, scale mosaic, `geq` posterize, `crop` |
| Aggregator | `clip_effects_filter_fragment` | Enabled-only, comma-join in stack order |
| Unit tests | `ffmpeg.rs` `#[cfg(test)]` | e.g. `clip_effects_skips_disabled_and_unknown`, gblur in chain |

**Gap vs queue:** [`FEATURES.md`](../../FEATURES.md) still lists “Additional catalog effects (sharpen, vignette, etc.)” unchecked; program preview does not reflect enabled stack (roadmap **FX-05**).

---

## Target scope (Post-MVP-FX+)

1. **Catalog expansion** — at minimum **sharpen** (`unsharp`) and **vignette** (`vignette`), following existing catalog + Rust kind string convention.
2. **Program preview** — new `clipEffectsPreview.ts` (roadmap name) applying approximate CSS on the program `<video>` layer, same composition point as color/transform.
3. **Parity disclaimer** — status line or stack hint where CSS cannot match FFmpeg (posterize, noise, mosaic).
4. **Tests** — extend Rust golden fragment tests for new kinds; optional FE unit test for CSS string builder.

Out of scope for this PR train: Camera blur, twirl, GL shaders, blend modes ([`../blend-modes.md`](../blend-modes.md)).

---

## CSS preview design (follow color pattern)

**Deep-dive (architecture, parity %, perf, phases):** [`02-post-mvp-fx-plus-preview-deep-dive.md`](./02-post-mvp-fx-plus-preview-deep-dive.md).

Reference implementation: [`clipcraft/src/lib/clipColorPreview.ts`](../../../clipcraft/src/lib/clipColorPreview.ts) — builds a single `filter` string; neutral → `undefined`; ProgramMonitor applies on video element.

Proposed module: `clipcraft/src/lib/clipEffectsPreview.ts`

| Pack 1 / FX+ kind | FFmpeg (export) | CSS preview strategy | Fidelity |
|-------------------|-----------------|----------------------|----------|
| `gblur` | `gblur=sigma=` | `filter: blur(Npx)` with `N ≈ sigma * k` (tune k ≈ 2–4 vs 1080p stage) | Medium |
| `noise` | `noise=alls=` | Optional `opacity` jitter or skip (no good CSS grain) | Low — omit or static overlay |
| `pixelize` | dual `scale` | No CSS — export-only chip in UI | Low |
| `posterize` | `geq` | No CSS — export-only | Low |
| `crop` | `crop=` | Reuse transform/crop preview if added; else `clip-path: inset(...%)` from percent params | Medium |
| `sharpen` (new) | `unsharp=luma_msize_x=5:luma_msize_y=5:luma_amount=` | `filter: contrast() saturate()` mild + optional `drop-shadow(0 0 0 …)` hack; better: small positive `contrast` mapping from amount | Low–medium |
| `vignette` (new) | `vignette=angle=PI/2` + strength params | `box-shadow: inset 0 0 Vpx Vpx rgba(0,0,0,a)` on frame wrapper, or radial-gradient mask on overlay div | Medium |

**Composition order (match export):** transform → opacity → color CSS filter → **effects CSS** on the same video node (concatenate `filter` strings: color then blur/sharpen; vignette may need sibling overlay div inside `program-monitor__composition`).

**ProgramMonitor touch:** `clipcraft/src/components/layout/ProgramMonitor.tsx` — compute `clipEffectsCssFilter(effects)` for base and overlay clips when `enabled` stack non-empty.

---

## FFmpeg: sharpen & vignette

Add arms in `single_effect_filter_fragment` (`ffmpeg.rs`):

| Kind | Filter | Suggested params (catalog mirrors Pack 1 style) |
|------|--------|--------------------------------------------------|
| `sharpen` | `unsharp` | `amount` 0.5–2.0 → `luma_amount`; fixed 5×5 matrix first ship |
| `vignette` | `vignette` | `strength` / `angle` — start with `angle=PI/2`, map strength to FFmpeg `eval=frame` mode per bundled filter docs |

Also extend:

| Layer | Path |
|-------|------|
| TS catalog | `effectCatalog.ts` — kinds, defaults, sliders |
| Wire params | `clip-schema.ts` / `effectParamsToExportWire` — snake_case for Rust `ClipEffectParams` |
| Rust struct | `clipcraft/src-tauri/src/clip_schema.rs` — optional fields on `ClipEffectParams` |
| CLIP_SCHEMA doc | `clipcraft/src/CLIP_SCHEMA.md` — effect order bullet |

Validate filters on **bundled** FFmpeg in CI ([`docs/FFMPEG.md`](../../FFMPEG.md)).

---

## Params UI

Reuse `InspectorEffectsStack` `EffectRow` param sliders driven by `EffectParamDef[]` — no new inspector surface.

| Effect | Params UI |
|--------|-----------|
| Sharpen | Amount (0–200% or 0.5–2.0 unsharp amount) |
| Vignette | Strength (0–100), optional softness if FFmpeg supports |

---

## Tests

| Layer | What to add |
|-------|-------------|
| Rust unit | `clip_effects_filter_fragment` contains `unsharp=` / `vignette=` for enabled rows; unknown/disabled unchanged |
| Rust unit | Stack order: color + sharpen + vignette ordering in `segment_video_filter_chain` snapshot |
| Manual / smoke | `docs/debug/V120_SMOKE_CHECKLIST.md` optional row: stack + export frame spot-check |
| FE (optional) | Pure function tests for `clipEffectsPreview.ts` neutral + single blur |

---

## Suggested PR scope

| PR | Contents |
|----|----------|
| **FX+-01** | Catalog + schema + Rust fragments + tests (sharpen, vignette); no preview |
| **FX+-02** | `clipEffectsPreview.ts` + ProgramMonitor wiring + disclaimer copy |
| **FX+-DOC** | `FEATURES.md` checkbox for additional catalog; `BUILD_QUEUE` **Post-MVP-FX+** when preview + 2 kinds ship |

Single combined PR acceptable if diff stays reviewable (~15–25 files max).

---

## Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| Preview ≠ export on sharpen/vignette | User trust | Label “approximate”; tune one reference clip |
| CSS `filter` stack limits | Broken preview on Safari/WebView | Test Tauri webview; split vignette to overlay div |
| `unsharp` on already graded `eq` chain | Halos on export | Document stack order; default mild amount |
| Param name drift TS ↔ Rust | Silent export drop | Mirror `sigma` / `block_size` pattern |
| Perf (blur CSS on 4K stage) | Janky scrub | Cap preview blur px; disable when playing if needed |

---

## File path index

| Area | Paths |
|------|-------|
| Inspector | `InspectorEffectsStack.tsx`, `InspectorEffectsTab.tsx`, `InspectorPanel.tsx` |
| Preview | `clipColorPreview.ts`, `clipTransformPreview.ts`, **new** `clipEffectsPreview.ts`, `ProgramMonitor.tsx` |
| Catalog / state | `effectCatalog.ts`, `clipEffects.ts`, `App.tsx` reducer ops |
| Export | `exportBuild.ts`, `clip-schema.ts`, `ffmpeg.rs` |
| Docs | `FEATURES.md`, `CLIP_SCHEMA.md`, `FEATURE_ROADMAP_POST_MVP.md` §1 |