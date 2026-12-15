# Clip video schema (v1)

Foundation for unrealized inspector features **B-1.13-06** (transform), **B-1.13-07** (color), and future stacked effects. Product direction: [COLOR_GRADING_DECISION.md](../../docs/research/COLOR_GRADING_DECISION.md) — primary correction on the **Edit** tab only.

## Scope (this change)

- Typed fields on `TimelineClip` (TypeScript) and `ExportClip` (Rust export DTO).
- Export invoke accepts transform, color, and optional `effects` on every clip.
- FFmpeg segment export applies **transform** (scale/pad/rotate), **opacity**, **color** (`eq` + `colorbalance`), and sequence **fps/size** (B-1.13-01…08).

Edit-tab color sliders, CSS program-monitor preview, and export share the same clip `color` fields (preview is approximate; see `docs/research/color-grading.md`).

## TypeScript (`clip-schema.ts` + `types.ts`)

| Field | Type | Default (neutral) |
|-------|------|-------------------|
| `transform.scalePercent` | number | `100` |
| `transform.positionX` / `positionY` | number (px) | `0` |
| `transform.rotationDeg` | number | `0` |
| `transform.anchorX` / `anchorY` | number (0–1) | `0.5` |
| `color.exposure` | number | `0` |
| `color.contrast` | number | `100` |
| `color.saturation` | number | `100` |
| `color.temperature` | number | `0` |
| `video.opacityPercent` | number | `100` |
| `video.blendMode` | `normal` \| … | `normal` |
| `effects[]` | optional `{ id, kind, enabled? }` | omitted |

Helpers:

- `NEUTRAL_CLIP_TRANSFORM`, `NEUTRAL_CLIP_COLOR`
- `withClipVideoDefaults(clip)` — merge partial clip with neutrals (import, load migrations).
- `timelineClipToExportWire(clip)` — snake_case payload for `export_project`.

New timeline clips should be created via `withClipVideoDefaults({ …trim fields })`. Split/duplicate inherits nested objects via object spread.

Omitted `transform` / `color` on `TimelineClip` are treated as neutral at export time.

## Rust (`clip_schema.rs` + `ffmpeg::ExportClip`)

Serde field names match the export wire format (snake_case), e.g. `scale_percent`, `trim_in_secs`.

`ExportClip` uses `#[serde(default)]` so legacy JSON with only `source_path` + trim still deserializes (neutrals applied).

## Export wire example

```json
{
  "clips": [
    {
      "source_path": "/media/shot.mov",
      "trim_in_secs": 1.0,
      "trim_out_secs": 5.0,
      "transform": {
        "scale_percent": 100,
        "position_x": 0,
        "position_y": 0,
        "rotation_deg": 0,
        "anchor_x": 0.5,
        "anchor_y": 0.5
      },
      "color": {
        "exposure": 0,
        "contrast": 100,
        "saturation": 100,
        "temperature": 0
      }
    }
  ],
  "output_path": "/out/export.mp4",
  "quality": "balanced"
}
```

## Planned pipeline order (effects research)

For implementers of B-1.13-06/07/08 and V1.14+:

```text
decode → crop (future) → transform → opacity/blend (B-1.13-08) → color (B-1.13-07) → composite
```

`effects[]` mirrors the reorderable Effects tab stack. Each entry includes `params` for Pack 1 kinds:
`gblur`, `noise`, `pixelize` (mosaic), `posterize`, `crop`. Export runs effects in array order **after**
transform and color (`segment_video_filter_chain` in `ffmpeg.rs`).

## Effects vs transitions (do not mix)

| Concern | Where it lives | Inspector tab | Export |
|---------|----------------|---------------|--------|
| Blur, mosaic, crop, etc. on one shot | `TimelineClip.effects[]` (V1 + V2 overlay clips) | **Effects** — selected clip | FFmpeg per-segment chain, then concat/xfade |
| Cross dissolve at an edit | `timeline.transitions[]` (`leadingClipId` → `trailingClipId`) | **Transitions** — fade block or cut pair | `merge_pair_with_xfade` after each clip is rendered **with its own effects** |

Rules:

- Transitions apply only between **adjacent** V1 clips with no gap (`exportableTransitions`).
- Transition duration shortens the collapsed program timeline by overlapping the outgoing tail and incoming head; it does **not** trim source in/out on the clips themselves.
- V2 has no transition list in v1; PiP/title overlays composite on top after V1 (+ transitions) is rendered.

Per-segment graph order in Rust: speed → transform → opacity → color → `effects[]` → (optional quality scale). Transition filters never run inside that chain.

## FFmpeg mapping (deferred)

| Control | Target filter (Agent-Color / Agent-Effects) |
|---------|-----------------------------------------------|
| Temperature | `colortemperature` or `colorbalance` |
| Exposure / contrast / saturation | `eq=` |
| Scale / position / rotation | `scale`, `pad`, `rotate` |

See [color-grading.md](../../docs/research/color-grading.md) and [effects.md](../../docs/research/effects.md).

## Consumers

| Agent / build | Uses schema for |
|---------------|-----------------|
| **Agent-Inspector** | B-1.13-06, B-1.13-08 UI (do not gate on this doc) |
| **Agent-Color** | B-1.13-07 + `segment_video_filter_chain` |
| **Agent-Effects** | Transform export + future `effects[]` |
