# 07 — Effects Pack 2 (motion tile, replicate, emboss, feather, ramp)

**Branch:** `cursor/implementation-research-8a33`  
**Prerequisite:** Pack 1 + [`02-post-mvp-fx-plus.md`](./02-post-mvp-fx-plus.md) (effects catalog + `segment_video_filter_chain` insertion)  
**Research:** [`EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md) §5–§7 Pack 2

Pack 2 ships **static** stylize/framing effects (no temporal dissolve). All are **M** difficulty — preview partial or export-first.

---

## 1. Pack contents & tiers

| Effect | D | FFmpeg primary | Preview feasibility | In stack order |
|--------|---|----------------|---------------------|----------------|
| **Motion Tile** | M | `tile`, `fillborders` | Canvas tiling approx | After transform, before color (or after color — **pick after color** to match Pack 1) |
| **Replicate** | M | `tile=layout=WxH` | Canvas mirror | Same |
| **Color Emboss** | M | `convolution` / `geq` | Export-first (CSS not equivalent) | After color |
| **Edge Feather** | M | Blurred alpha matte + `crop` | Weak CSS; pairs with **Crop** from Pack 1 | **After crop**, before opacity |
| **Ramp** | M | `geq` / `blend` gradient mask | WebGL/canvas | After color, before composite |

**Also in roadmap:** Iris Round transition — see **03-transitions-export**, not this pack.

---

## 2. Per-effect implementation notes

### 2.1 Motion Tile

**Params (sketch):**

```json
{ "kind": "motionTile", "params": { "mirrorEdges": true, "outputWidthPercent": 120, "outputHeightPercent": 120, "phaseX": 0, "phaseY": 0 } }
```

**FFmpeg:**

```text
tile=layout=1x1:margin=0:padding=0:init_padding=0,
pad=w=iw*1.2:h=ih*1.2:x=(ow-iw)/2:y=(oh-ih)/2:color=0x00000000,
fillborders=mode=mirror
```

Tune `tile` + `pad` to match Premiere “output size” semantics; document as **approximate** for mirror vs repeat.

**Preview:** Repeat `drawImage` on canvas with phase offset — optional **export-only** chip if deferred.

### 2.2 Replicate

**Params:** `{ "columns": 2, "rows": 2, "offsetX": 0, "offsetY": 0 }`

**FFmpeg:**

```text
tile=layout=2x2:margin=0:padding=0
```

Validate max grid (e.g. 8×8) for performance.

**Preview:** Canvas tile of current video frame — reasonable at 1080p if throttled during scrub.

### 2.3 Color Emboss

**Params:** `{ "angleDeg": 135, "height": 1.0, "blendPercent": 50 }`

**FFmpeg:**

```text
convolution='0 -1 0 -1 1 1 0 1 0':0.5:0.0,
eq=contrast=1.2
```

Rotate kernel from `angleDeg`. Optional color preserve via `hue=s=0` on duplicate + `blend`.

**Preview:** Mark **export-only** in catalog (`previewTier: "export-only"`).

### 2.4 Edge Feather

**Depends:** Crop effect from Pack 1 (`crop` filter with L/T/R/B %).

**Params:** `{ "featherPx": 20 }` on crop instance or sibling `edgeFeather` effect.

**FFmpeg pattern:**

```text
split[a][b];
[a]crop=…,geq=…(alpha falloff)[am];
[b]crop=…[bm];
[am][bm]overlay
```

Simpler v1: feather only on **full-frame** crop via `vignette` on cropped alpha — acceptable shortcut; label *"Soft crop edge (approx)"*.

**Preview:** Defer.

### 2.5 Ramp

**Params:** `{ "colorStart": "#000000", "colorEnd": "#ffffff", "angleDeg": 90, "blendPercent": 40 }`

**FFmpeg:**

```text
geq=r='…gradient expr…':g='…':b='…'[grad];
[0:v][grad]blend=all_mode=overlay:all_opacity=0.4
```

Start with **2-color linear ramp** + single blend mode; no 4-point Premiere geometry in v1.

**Preview:** Canvas linear gradient overlay — feasible; mark **approx** until golden-frame.

---

## 3. Stack order (canonical)

Insert in `segment_video_filter_chain` after **`clip_color_filter_fragment`** and before **`clip_opacity_filter_fragment`** / quality scale:

```text
setpts (speed)
→ transform (scale/pad/rotate)
→ [crop]                    ← Pack 1
→ [edgeFeather]             ← requires crop matte
→ color (eq/colorbalance)
→ [motionTile | replicate | colorEmboss | ramp]   ← Pack 2
→ opacity
→ scale to sequence / compact
```

**Overlay path:** duplicate insertion in `overlay_segment_video_filter_chain` (same helper as Pack 1).

**V1 vs V2:** Effects run **per clip segment** before `composite_v2_overlays_on_base`; they do not replace track-level dissolve (`xfade`).

---

## 4. Catalog & schema

Extend `effectCatalog.ts` (from Pack 1 / **02**) with Pack 2 kinds:

| `kind` | Param keys |
|--------|------------|
| `motionTile` | mirrorEdges, outputWidthPercent, outputHeightPercent, phaseX, phaseY |
| `replicate` | columns, rows, offsetX, offsetY |
| `colorEmboss` | angleDeg, height, blendPercent |
| `edgeFeather` | featherPx |
| `ramp` | colorStart, colorEnd, angleDeg, blendPercent |

Rust: `effect_filter_fragment(kind, params) -> String` with validation + caps (max effects depth 5).

Wire: reuse existing `effects[]` on `ExportClipWire` (`clip-schema.ts` already has partial param keys — extend for Pack 2).

---

## 5. Tests

| Test | |
|------|---|
| Each `kind` produces stable filter substring | Rust `#[test]` |
| `ffmpeg -filters` lists `tile`, `convolution`, `blend`, `geq` | CI allowlist |
| Stack of 3 Pack 2 effects does not panic builder | Rust |
| Inspector add/reorder Pack 2 effects | FE smoke (optional) |

---

## 6. Phased agent PRs

| PR | Scope |
|----|-------|
| **FX-P2-1** | Replicate + Motion Tile (tile filters) + catalog UI |
| **FX-P2-2** | Color Emboss + export-only chip |
| **FX-P2-3** | Edge Feather (requires Pack 1 crop merged) |
| **FX-P2-4** | Ramp + canvas preview approx |

**Parallelism:** P2-1 and P2-2 disjoint after Pack 1 on integration tip; P2-3 blocked on crop.

---

## 7. Preview summary

| Effect | Program monitor |
|--------|-----------------|
| Motion Tile | Canvas approx or export-only |
| Replicate | Canvas approx |
| Color Emboss | Export-only |
| Edge Feather | Export-only |
| Ramp | Canvas approx + chip |

Align with **05** badge UX: `previewTier` on catalog entries.