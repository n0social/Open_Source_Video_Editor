# 06 — Blend modes export (V2 composite)

**Branch:** `cursor/implementation-research-8a33`  
**Build IDs:** `B-1.13-08` (inspector UI shipped) · `B-1.16-01` / `B-1.16-04` (V2 composite export)  
**Research:** [`blend-modes.md`](../blend-modes.md)  
**Owner:** Agent-Effects + export (S6)

Editor persists **`video.opacity`** and **`video.blendMode`** on V1/V2 clips. Program monitor stacks V2 over V1 at **100% opacity, Normal blend** only. Export applies **per-clip opacity** in segment chains but **`composite_v2_overlays_on_base` uses `overlay=` with no `blend_mode`**.

---

## 1. Current state

### 1.1 Inspector & schema

| Piece | Path | State |
|-------|------|-------|
| UI | `clipcraft/src/components/inspector/ClipVideoSection.tsx` | Opacity slider; blend dropdown: Normal, Multiply, Screen, Overlay |
| Defaults | `clipcraft/src/clip-schema.ts` | `blendMode: "normal"`, `opacity` 100% |
| Wire | `clipVideoToExportWire` | `blend_mode`, `opacity_percent` on export clip |
| User copy | `ClipVideoSection` hint | Non-normal stored; **V1.16 export composites Normal overlays at 100% opacity** |

### 1.2 Program monitor

| Piece | Path | State |
|-------|------|-------|
| Stack | `ProgramMonitor.tsx` | Base V1 video + optional V2 overlay video |
| Styles | Transform + color filters per layer | **No** `mix-blend-mode`, **no** `opacity` on overlay from clip |
| Comment | Props | *V2 overlay … at 100% opacity* |

### 1.3 Export

| Piece | Path | State |
|-------|------|-------|
| Segment chain | `ffmpeg.rs` → `segment_video_filter_chain` / `overlay_segment_video_filter_chain` | `clip_opacity_filter_fragment` from `opacity_percent` |
| V2 composite | `composite_v2_overlays_on_base` | Sequential `overlay=0:0:enable='between(t,…)'` — **ignores `blend_mode`** |
| Struct | `ExportClip` / overlay clip | Fields `blend_mode: String` present (default `"normal"`) |

**Gap:** Multiply/Screen/Overlay selections persist in `.prj` but export + preview do not apply them on the V2-over-V1 composite.

---

## 2. Goals

| Phase | Deliverable |
|-------|-------------|
| **BM-1** | V2 overlay export respects **opacity** in composite graph (if not already end-to-end on overlay inputs) |
| **BM-2** | Curated modes **multiply, screen, overlay** via FFmpeg **`blend`** filter between base and overlay at enable window |
| **BM-3** | Program monitor **canvas or `mix-blend-mode`** preview for two-layer stack when V2 active |
| **BM-4** | Normal mode stays on **`overlay`** (alpha-aware) for performance |

Out of scope v1: Soft Light, HSL modes, Dissolve blend, full Premiere catalog ([`blend-modes.md`](../blend-modes.md) §2).

---

## 3. FFmpeg graph design

### 3.1 Mode routing

| Editor `blendMode` | Composite filter | Notes |
|--------------------|-------------------|-------|
| `normal` | `overlay=x=y` with alpha from segment chain | Current path; opacity via `format=yuva420p` + `colorchannelmixer=aa=` or pre-applied in segment |
| `multiply` | `blend=all_mode=multiply` | Same geometry as full-frame overlay |
| `screen` | `blend=all_mode=screen` | |
| `overlay` | `blend=all_mode=overlay` | Name collision with filter — use `all_mode=overlay` on **blend** filter |

Helper:

```rust
fn blend_mode_to_ffmpeg(mode: &str) -> Result<&'static str, String> {
  match mode {
    "normal" => Err("use overlay path".into()),
    "multiply" => Ok("multiply"),
    "screen" => Ok("screen"),
    "overlay" => Ok("overlay"),
    _ => Err(format!("Unsupported blend mode: {mode}")),
  }
}
```

### 3.2 `composite_v2_overlays_on_base` refactor

For each overlay index:

1. Build overlay segment (existing) — includes transform, color, opacity in `overlay_segment_video_filter_chain`.
2. Scale overlay to sequence dimensions (already in segment export).
3. **Branch:**
   - **`normal`:** append `overlay=0:0:enable='between(t,start,end)'` (current).
   - **non-normal:** append subgraph:

```text
{base}{fg}blend=all_mode={mode}:all_opacity=1:enable='between(t,start,end)'[v{i}];
```

4. Chain labels `{current}` → `{out}` as today.

**Opacity:** Prefer baking into overlay segment via `clip_opacity_filter_fragment` before blend; if partial opacity + multiply, verify `blend` vs `overlay` alpha semantics in one golden test.

### 3.3 PiP / positioned overlays (V1.17)

When `overlay` uses non-zero x/y (PiP), **`blend`** still requires same-size planes — use `scale2ref` + `pad` to full canvas before `blend`, or crop base region. Document in **BM-2** PR if PiP lands first.

---

## 4. Preview plan

### 4.1 Short-term (BM-3a)

On `program-monitor__composition`:

- Apply `opacity` from `withClipVideoDefaults(overlay).video.opacityPercent` to overlay `<video>`.
- If `blendMode === "normal"` → no `mix-blend-mode`.
- Else set `mix-blend-mode: multiply | screen | overlay` on overlay element.

**Caveats:** Letterboxing, transform origin, and YUV rounding vs FFmpeg — show **Preview approximate** chip (same pattern as **05**).

### 4.2 Medium-term (BM-3b)

Canvas 2D composite per frame:

1. Draw base V1 frame to canvas.
2. Draw V2 with `globalCompositeOperation` mapped from `blendMode`.
3. Throttle during scrub.

Align coefficients with export golden-frame tests in `blend-modes.md` §3.3.

---

## 5. Validation & CI

| Test | Assertion |
|------|-----------|
| Rust unit | `blend_mode_to_ffmpeg("multiply")` → `multiply` |
| Rust unit | Filter complex for one V2 overlay with multiply contains `blend=all_mode=multiply` |
| Rust unit | Normal path unchanged — no `blend=` |
| Bundled FFmpeg | `ffmpeg -filters` includes `blend` + required modes |
| Golden frame (optional) | Still PNG diff base vs multiply at 50% opacity |

Fail export closed on unknown `blend_mode` string (mirror transition type policy in **03**).

---

## 6. Inspector & product copy updates

When **BM-2** ships:

| Location | Update |
|----------|--------|
| `ClipVideoSection.tsx` | Remove “V1.16 export composites Normal only” stub; add per-mode export badge if preview lags |
| `FEATURES.md` | Tick blend export for curated modes |
| `BUILDSET.md` | `B-1.16-04` partial → done |

---

## 7. Phased PRs

| PR | Scope |
|----|-------|
| **BM-1** | Overlay opacity in program monitor + verify export segment opacity on V2 |
| **BM-2** | Rust `composite_v2_overlays_on_base` blend branch + tests |
| **BM-3** | CSS or canvas preview + approximate chip |

**Soft dependency:** **02-post-mvp-fx-plus** catalog patterns for `previewTier` on inspector hints.

**Parallel:** Can land after V2 track export exists on integration tip; no blocker from transitions.

---

## 8. File checklist

| Path | Change |
|------|--------|
| `clipcraft/src-tauri/src/ffmpeg.rs` | `composite_v2_overlays_on_base`, `blend_mode_to_ffmpeg` |
| `clipcraft/src/components/layout/ProgramMonitor.tsx` | Opacity + mix-blend-mode or canvas |
| `clipcraft/src/components/inspector/ClipVideoSection.tsx` | Copy when shipped |
| `clipcraft/src/lib/exportBuild.ts` | Confirm wire passes `blend_mode` on overlay clips |
| `docs/research/blend-modes.md` | Implementation status § |
| `docs/BUILDSET.md` | Status for B-1.13-08 / B-1.16-* |