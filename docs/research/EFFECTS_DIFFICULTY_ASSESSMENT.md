# Premiere-style effects & transitions — difficulty assessment

**Branch:** `cursor/research-effects-difficulty-8a33`  
**Status:** Research only (no implementation)  
**Last updated:** 2026-12-14  
**Baseline:** `origin/cursor/wave3-integration-8a33` (RenderEdit Studio / ClipCraft — Tauri + React + bundled FFmpeg)  
**Audience:** Coordinator (Sky), Agent-Effects, export (S6), inspector (S2)

**Companion docs:** [`effects.md`](./effects.md) · [`transitions.md`](./transitions.md) · [`FEATURE_ROADMAP_POST_MVP.md`](../FEATURE_ROADMAP_POST_MVP.md) · [`CLIP_SCHEMA.md`](../../clipcraft/src/CLIP_SCHEMA.md)

---

## 1. Executive summary

RenderEdit already ships a **full clip video pipeline** on export (speed → transform → opacity → color) and **cross dissolve** on the timeline (`xfade` + `acrossfade`). The requested **Premiere-style effect stack** and **extra transition types** are mostly **FFmpeg-feasible**, but every effect still needs shared **catalog + params schema**, **inspector stack UI**, **graph insertion in `ffmpeg.rs`**, and a **preview story** (today: program monitor uses CSS for transform/color; effects have no preview path).

| Metric | Count |
|--------|------:|
| **Effects assessed** | 16 |
| Difficulty **S** | 5 |
| Difficulty **M** | 7 |
| Difficulty **L** | 3 |
| Difficulty **XL** | 1 |
| **Transitions assessed** | 4 (1 already shipped) |
| Transition **S** | 3 |
| Transition **M** | 1 |

**Recommended first five effects (after shared FX foundation):** Gaussian Blur, Noise, Mosaic, Posterize, Crop.

**Recommended first three transitions (beyond cross dissolve):** Linear Wipe, Dip to Black, Iris Round (`circleopen`).

**Honest parity:** Several Premiere effects (especially **Camera Blur**, **Alpha Glow**, **Block Dissolve**, **Twirl**) are either approximations or custom graphs in FFmpeg — not 1:1 with GPU-centric Adobe implementations.

---

## 2. Codebase baseline (what exists today)

| Area | Location | State |
|------|----------|--------|
| **Effects tab** | `clipcraft/src/components/inspector/InspectorEffectsTab.tsx` | **Speed / fit-to-fill only** (V1.18). Copy notes stacked filters are deferred. |
| **Effect stub schema** | `clipcraft/src/clip-schema.ts` → `ClipEffectStub { id, kind, enabled? }` | Serialized in `.prj` / export wire; **no `params`**. Comment: *not rendered* for arbitrary stacks. |
| **Deferred stack UI** | `InspectorDeferredStackTab.tsx` | Legacy chrome; **not** wired in current `InspectorPanel` (transitions + speed use dedicated tabs). |
| **Export clip build** | `clipcraft/src/lib/exportBuild.ts` | Maps timeline clips → `ExportClipWire` via `timelineClipToExportWire`; passes through `effects[]` unchanged. |
| **FFmpeg per-clip chain** | `clipcraft/src-tauri/src/ffmpeg.rs` → `segment_video_filter_chain` | Applies `setpts` (speed), transform (scale/pad/rotate), opacity (`colorchannelmixer` alpha), color (`eq` + `colorbalance`). **`effects` vec is ignored.** |
| **V2 overlays** | `overlay_segment_video_filter_chain` | Same stack on PiP/text paths; effects would need duplication or shared builder. |
| **Transitions model** | `clipcraft/src/types.ts` → `TimelineTransition` = `crossDissolve` only | Layout, add/resize/remove in editor + `InspectorTransitionsTab`. |
| **Transition export** | `merge_pair_with_xfade` in `ffmpeg.rs` | Hard-coded `xfade=transition=fade`. Wire field `transition_type` is sent from TS but **not read** in Rust yet. |
| **Research** | `docs/research/effects.md`, `transitions.md` | Pipeline order, `xfade` taxonomy, phased GPU preview guidance. |

**Planned stack order** (from `CLIP_SCHEMA.md` + effects research):  
`decode → [speed/retime] → crop (future) → transform → opacity → color (Edit tab) → **user effect stack** → composite / quality scale`.

For implementers: insert **reorderable `effects[]`** after color (or after crop when crop ships) and before compact quality scale, on both V1 segments and overlay chains.

---

## 3. Shared foundation (blocks all packs)

| Work item | Difficulty | Notes |
|-----------|------------|-------|
| `effects[]` → `{ kind, enabled, params }` + schema version | **M** | See [`FEATURE_ROADMAP_POST_MVP.md`](../FEATURE_ROADMAP_POST_MVP.md) FX-01. Migration from stub rows. |
| `effectCatalog.ts` + Rust mirror for filter strings | **M** | Single source of truth; validate on export. |
| `segment_video_filter_chain` + overlay parity | **M** | Chain `kind` fragments; cap depth (e.g. 5). |
| Inspector stack UI (add/remove/reorder/toggle/params) | **M** | FX-02; timeline **FX** badge. |
| Preview mapping | **M–L** | CSS `filter` for blur/noise/contrast-like ops; distortions **export-only** or low-fi unless WebGL compositor. |
| Tests | **M** | Rust unit tests on filter fragments (pattern exists for color/speed). |

**Without this foundation, individual effects are spikes only** — not shippable product.

---

## 4. Difficulty legend

| Size | Meaning |
|------|---------|
| **S** | Native FFmpeg filter(s), few parameters, preview approx easy; ≤1 week agent slice after foundation. |
| **M** | Multiple filters or UI nuance; preview partial; overlay path + edge cases. |
| **L** | No direct filter analog; multi-pass alpha graphs; temporal/random behavior; weak preview. |
| **XL** | Poor FFmpeg match to Premiere; needs custom expressions, external tooling, or accept “inspired by” naming. |

**Preview columns:** **WebView** = program monitor in Tauri/Electron shell; **Export** = bundled FFmpeg truth.

---

## 5. Video effects — per-item assessment

### 5.1 Blur & Sharpen

| Effect | D | FFmpeg feasibility | UI / data model | Preview | Premiere parity gap |
|--------|---|-------------------|-----------------|---------|---------------------|
| **Gaussian Blur** | **S** | `gblur=sigma=X` (or `boxblur` for cheaper). | `params: { radius or sigma }`. | WebView: CSS `filter: blur(px)` scaled to sigma (approx). Export: exact. | Premiere “Gaussian Blur” ≈ same; no CPU perf tuning like Adobe. |
| **Camera Blur** | **XL** | No true lens bokeh / depth map. Approx: radial `gblur` + `vignette`, or fixed `boxblur` on masked regions. `lenscorrection` is geometric distortion, not defocus. | Would need fake “blur amount + choke” params; cannot match Premiere UI without misleading labels. | Poor in WebView. | **Large:** Adobe uses accelerated camera lens blur with highlight shape; FFmpeg is uniform blur unless you build depth-based workflows (matte / AI depth — out of scope). Recommend ship as **“Soft defocus (approx)”** or defer. |

*Note:* List did not include **Sharpen**; if added, `unsharp` is **S** (same pack as Gaussian).

### 5.2 Stylize & Distort

| Effect | D | FFmpeg feasibility | UI / data model | Preview | Premiere parity gap |
|--------|---|-------------------|-----------------|---------|---------------------|
| **Alpha Glow** | **L** | Edge glow needs alpha: duplicate stream → `gblur` on alpha or `geq` edge detect → add/blend. Requires `yuva420p` / `overlay` stack. | Threshold, blur radius, glow color, intensity. | Hard in CSS on `<video>` without canvas/WebGL. | Premiere glows **premultiplied alpha** edges; FFmpeg chain is fragile on yuv420 export (alpha often dropped at end). May force glow on pre-composite RGB only. |
| **Block Dissolve** | **L** | Premiere dissolves blocks **over time** (stochastic grid). FFmpeg: no single filter; `geq`/`noise`/`tblend` hacks per frame are slow and hard to seek-preview. | Block size, variance, seed; must be deterministic for export. | Export-only realistic. | **Large:** temporal dissolve effect ≠ static mosaic. |
| **Color Emboss** | **M** | `convolution` kernel or `geq` derivative-like ops; optional `hue`/`eq` for “color” emboss. | Angle, height, blend amount. | Partial: CSS not equivalent. | Acceptable “looks embossed” parity; not identical lighting model. |
| **Magnify** | **M** | Loupe: `crop` + `scale` region, or `overlay` magnified patch; optional circular mask via `geq`. Static magnify **M**; animated center **L**. | Center X/Y, radius, zoom factor. | Canvas/WebGL easiest; else export-only. | Premiere magnify can track motion (keyframes) — keyframes out of scope → static only. |
| **Mosaic** | **S** | `pixelize=w:h` (or scale down/up). | Block width/height. | CSS doesn’t pixelize video cleanly — scale trick or export-only. | Close visual match for flat mosaic. |
| **Posterize** | **S** | `elbg` (posterize levels) or `palettegen` pipeline for extreme cases. | Levels / steps. | CSS `contrast` hack is weak; export OK. | Reasonable match at low levels. |
| **Ramp** | **M** | Gradient overlay: `geq`/`blend` with generated ramp, or `drawbox`/`fade` on mask. Premiere “Ramp” is 4-point color gradient over image. | Start/end colors, blend mode, mask shape. | WebGL or canvas. | Gradient geometry and blend modes differ from Adobe’s effect. |
| **Replicate** | **M** | `tile=layout=WxH:margin=0:padding=0` on frame (counts as grid duplicate). | Columns, rows, offset. | Tiling visible in preview via canvas mirror of transform path. | Static grid replicate OK; motion replicate N/A. |
| **Twirl** | **L** | No `twirl` filter. Polar remapping via `geq` (expr per pixel) is **very slow**; small resolutions only. | Angle, radius, center. | Export-only / proxy res preview. | **Large** without GPU mesh warp. |

### 5.3 Transform & Framing

| Effect | D | FFmpeg feasibility | UI / data model | Preview | Premiere parity gap |
|--------|---|-------------------|-----------------|---------|---------------------|
| **Crop** | **M** | `crop=w:h:x:y` from **L/T/R/B %**; optional zoom-to-fill = extra `scale` (Premiere crop “zoom” checkbox). Overlaps motion transform — order must be **crop before transform** per research. | Four edges %, zoom boolean. | CSS `clip-path` or object-position approx. | Resolve uses pixels + softness; % is Premiere-like. Feather separate (below). |
| **Edge Feather** | **M** | Native `crop` has no softness: feather = blurred alpha matte × crop, or `vignette`-like falloff on edges. | Feather pixels/radius on crop mask. | Weak CSS. | Premiere **Crop** effect doesn’t always include feather; Resolve “softness” — similar gap. |
| **Motion Tile** | **M** | `tile` with mirror flags / `pad` + `tile` for repeat; mirror edges via `split`/`overlay` or `fillborders`. | Output width/height, mirror, phase. | Canvas tiling approx. | Reasonable for static tile; not infinite motion blur tile. |

### 5.4 Color & Utility

| Effect | D | FFmpeg feasibility | UI / data model | Preview | Premiere parity gap |
|--------|---|-------------------|-----------------|---------|---------------------|
| **Color Mixer** | **L** | Per-channel gains: `colorchannelmixer`, `curves`, or `geq`. Premiere RGB/HSL/S curves mixer is rich. | Many sliders; preset “restore defaults”. | Partial via CSS filters (imprecise). | **Large** vs full Lumetri / mixer; overlap with Edit-tab `eq` — product decision: keep Edit = primary grade, Mixer = stylistic channel tweak. |
| **Noise** | **S** | `noise=alls=…:allf=t+u` (film grain). | Amount, type (uniform vs temporal). | CSS grain weak; export good. | Adequate for grain; not Premiere’s animated noise per channel without more params. |

---

## 6. Video transitions — per-item assessment

| Transition | D | Shipped? | FFmpeg feasibility | UI / data model | Preview | Notes |
|------------|---|----------|-------------------|-----------------|---------|-------|
| **Cross dissolve** | **S** | **Yes** | `xfade=transition=fade` + `acrossfade` | `TimelineTransition.type = crossDissolve` | Timeline block; program blend TBD polish | Exists end-to-end; `transition_type` on wire unused in Rust (always `fade`). |
| **Dip to Black** | **M** | No | `xfade=transition=fadeblack` (video). Audio: **not** a crossfade — prefer `afade=t=out` on A tail + short silence + `afade=t=in` on B (see transitions research). | Extend enum: `dipToBlack`; optional “hold black” frames. | Opacity dip approx in monitor; audio policy must be documented. | Semantic mismatch if forced through `acrossfade` only. |
| **Linear Wipe** | **S** | No | `xfade=transition=wipeleft|wiperight|wipeup|wipedown`; angle UI maps to 4 presets first. | `wipeAngle` or `direction` enum + duration (reuse cross dissolve duration UX). | CSS clip-path animation approx during overlap window. | Same overlap math as dissolve; **only** `transition=` changes in `merge_pair_with_xfade`. |
| **Iris Round** | **S** | No | `xfade=transition=circleopen` or `circleclose` / `circlecrop` (verify look). | `irisMode: open|close`; center usually frame center. | Radial mask in canvas preview. | Premiere “Iris Round” ≈ circle iris family; FFmpeg has multiple circle modes — pick one in catalog. |

**Transition foundation (shared):** generalize `merge_pair_with_xfade(..., transition_name)` from `transition_type`; map TS enum → FFmpeg string; extend `ExportTransitionWire` union; optional transition picker in `InspectorTransitionsTab`.

---

## 7. Phased rollout

### Pack 0 — Platform (prerequisite)

- FX-01…03 from post-MVP roadmap: schema, catalog, one effect E2E, tests.
- Transition type parameterization in Rust export (unblocks wipes/dips without new timeline UX).

### Pack 1 — “MVP effects pack” (fast wins + crop)

| Deliver | Items |
|---------|--------|
| Effects | Gaussian Blur, Noise, Mosaic, Posterize, **Crop** |
| Transitions | Linear Wipe (one direction), Dip to Black |
| Rationale | All map to 1–2 filters; teaches stack UI; crop unblocks framing workflows. |

### Pack 2 — “Motion & stylize light”

| Deliver | Items |
|---------|--------|
| Effects | Motion Tile, Replicate, Color Emboss, Edge Feather (with crop), Ramp (simple 2-color) |
| Transitions | Iris Round |
| Rationale | Still mostly static; ramps/feather need masks but no temporal dissolve. |

### Pack 3 — “Heavy / honesty tier”

| Deliver | Items |
|---------|--------|
| Effects | Magnify (static), Alpha Glow, Block Dissolve, Twirl, Color Mixer (reduced param set), Camera Blur **or** renamed defocus approx |
| Rationale | Label as **approximate** in UI; preview export-only or proxy; consider **not** shipping Camera Blur / Twirl until WebGL preview or accept parity disclaimer. |

---

## 8. FFmpeg filter cheat sheet (requested names)

| User effect | Primary FFmpeg building blocks |
|-------------|-------------------------------|
| Gaussian Blur | `gblur`, `boxblur` |
| Camera Blur (approx) | `gblur`/`boxblur` + `vignette` mask (not true bokeh) |
| Alpha Glow | `split`, `alphaextract`, `gblur`, `overlay`, `format=yuva420p` |
| Block Dissolve | `geq`, `noise`, `tblend` (custom; no standard) |
| Color Emboss | `convolution`, `geq` |
| Magnify | `crop`, `scale`, `overlay` |
| Mosaic | `pixelize` |
| Posterize | `elbg` |
| Ramp | `geq`, `blend`, `fade` on masks |
| Replicate | `tile` |
| Twirl | `geq` (polar expr) — slow |
| Crop | `crop`; zoom `scale` |
| Edge Feather | blurred mask + `alphamerge` / `overlay` |
| Motion Tile | `tile`, `fillborders` |
| Color Mixer | `colorchannelmixer`, `curves` |
| Noise | `noise` |
| Cross dissolve | `xfade=fade`, `acrossfade` (**shipped**) |
| Dip to Black | `xfade=fadeblack`, `afade` chains |
| Linear Wipe | `xfade=wipeleft` (etc.) |
| Iris Round | `xfade=circleopen` / `circleclose` |

Validate filter presence in CI via `ffmpeg -filters` on the **bundled** binary ([`FFMPEG.md`](../FFMPEG.md)).

---

## 9. Adobe / Premiere parity — candid summary

Conceptual reference only (engineering feasibility, not UI copy):

1. **Fixed vs stacked effects:** Premiere keeps Motion/Opacity as fixed effects; RenderEdit already exposes transform/opacity/color on **Edit**. The assessed list belongs in **reorderable stack** — matches Adobe “standard” effects bucket.
2. **GPU quality:** Adobe blurs, glows, and warps are GPU-optimized with many presets; FFmpeg path is **CPU**, deterministic, and sometimes **orders of magnitude slower** for expression-based warp (Twirl, Block Dissolve).
3. **Camera Blur:** Adobe “camera lens blur” ≈ depth-aware bokeh; FFmpeg has **no equivalent** without mattes/depth — treat as different product feature or XL deferral.
4. **Alpha Glow:** Depends on consistent alpha through pipeline; export today ends in `yuv420p` for delivery — glow may need to be **baked before final encode** and won’t match interactive Adobe glow on transparent sources.
5. **Block Dissolve:** Temporal stochastic effect; FFmpeg wants static filters per frame — parity requires custom frame loop or `sendcmd` (heavy).
6. **Transitions:** Wipes/irises/dips are **well covered** by `xfade` enum once plumbing exists; audio dips need **different** rules than cross dissolve (already noted in [`transitions.md`](./transitions.md)).
7. **Color Mixer vs Lumetri:** Edit tab already plans primary correction; full Premiere Color Mixer parity belongs in color research, not this stack.

---

## 10. Risks & dependencies

| Risk | Impact | Mitigation |
|------|--------|------------|
| `effects[]` still stub on export | User adds FX, export ignores | FX-03 gate; integration test with golden project |
| Overlay (V2/PiP) missing FX | PiP looks unprocessed | Shared `apply_effect_stack()` used by segment + overlay chains |
| Preview ≠ export | Trust erosion | Per-effect “preview approximate” chips; prioritize S-tier preview mapping |
| Transition audio on dips | Wrong sound | Separate audio planner per `transition_type` |
| Performance | 4K + twirl `geq` impractical | Cap resolution in preview; warn on export |
| Scope creep | Keyframed effect params | Static params only in packs 1–2 |

**Dependencies:** V1.13 sequence size/fps (shipped), V1.14 transition overlap model (shipped), post-MVP **Effects tab stack** (not shipped), bundled FFmpeg pin (B-1.20).

---

## 11. References (repo)

| Resource | Path |
|----------|------|
| Export filter chain | `clipcraft/src-tauri/src/ffmpeg.rs` |
| Export wire builder | `clipcraft/src/lib/exportBuild.ts`, `timelineClipToExportWire` |
| Effect stub | `clipcraft/src/clip-schema.ts` |
| Effects tab (speed) | `clipcraft/src/components/inspector/InspectorEffectsTab.tsx` |
| Transitions tab | `clipcraft/src/components/inspector/InspectorTransitionsTab.tsx` |
| Transition layout/export | `clipcraft/src/lib/transitions.ts`, `merge_pair_with_xfade` |
| Post-MVP FX plan | `docs/FEATURE_ROADMAP_POST_MVP.md` |

---

## 12. Decision log

| Date | Decision |
|------|----------|
| 2026-12-14 | Assessed 16 Premiere-named video effects + 4 transitions against current wave3-integration codebase. |
| 2026-12-14 | Recommend Pack 1: Gaussian Blur, Noise, Mosaic, Posterize, Crop + Linear Wipe + Dip to Black. |
| 2026-12-14 | Camera Blur, Twirl, Block Dissolve flagged XL/L with explicit non-parity or rename. |

*Author: research task `cursor/research-effects-difficulty-8a33` (Sky / coordinator brief).*