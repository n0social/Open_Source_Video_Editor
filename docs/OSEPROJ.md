# RenderEdit Studio project format (`.prj`)

Version **1** — **V1.2** / `B-1.2-01`. UTF-8 JSON; media is referenced by path, not embedded.

## Identity

| Field | Value |
|-------|--------|
| Extension (primary) | `.prj` |
| Extension (legacy) | `.oseproj` (same JSON) |
| `schema` (save) | `renderedit.prj` |
| `schema` (legacy read) | `clipcraft.oseproj` |
| `version` | `1` (integer) |

Unknown `schema` or unsupported `version` must be rejected on load.

## Document shape

```json
{
  "schema": "renderedit.prj",
  "version": 1,
  "meta": { "title": "Untitled Project", "savedAt": "2026-12-13T20:00:00.000Z" },
  "sequence": { "id": "…", "name": "Sequence 1", "fps": 30, "width": 1920, "height": 1080 },
  "bin": { "assets": [] },
  "timeline": { "clips": [] }
}
```

### `meta`

- `title` (required string) — shown in the top bar
- `savedAt` (optional ISO-8601 UTC) — set when saving

### `sequence`

Sequence metadata (fps and frame size for export / future multi-sequence). Clip **order** on the timeline is the array order in `timeline.clips`; there is no per-clip `start` in v1.

### `bin.assets[]`

Same fields as runtime `MediaAsset`: `id`, `path`, `name`, `duration`, optional `width`/`height`, `hasAudio`, `hasVideo`. Paths may be absolute (relative paths + relink: **B-1.2-04**).

### `timeline.clips[]`

`id`, `assetId` (must exist in bin), `label`, `trimIn`, `trimOut` (seconds into source; `trimOut > trimIn`). Optional `transform`, `color`, `effects` per `clip-schema.ts`. `sourcePath` is **not** stored (resolved from the bin asset on load).

Optional **V1.19** fields on `timeline`:

- `markers[]` — `{ id, time, name, color }` (seconds on collapsed program timeline)
- `exportIn` / `exportOut` — sequence export range in seconds (either may be omitted)

On **Open**, reachable media paths are re-probed to refresh duration/metadata.

## Implementation

| Piece | Path |
|-------|------|
| Parse / serialize | `clipcraft/src/oseproj.ts` |
| Open / Save / Save As | `clipcraft/src/lib/project-io.ts`, `clipcraft/src/lib/tauri.ts` |
| Disk I/O | `read_text_file`, `write_text_file` in `clipcraft/src-tauri/src/commands.rs` |

## Deferred

Autosave (**B-1.2-05**), recent projects (**B-1.2-03**), relink (**B-1.2-04**), new/close with dirty confirm (**B-1.2-06**).