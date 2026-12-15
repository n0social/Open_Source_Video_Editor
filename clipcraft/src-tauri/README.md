# RenderEdit Studio Tauri backend

Rust commands for media probe, timeline export, and FFmpeg resolution.

## FFmpeg / ffprobe resolution

Resolution order (see also [`docs/FFMPEG.md`](../../docs/FFMPEG.md)):

1. **Bundled** binaries under `src-tauri/binaries/<target-triple>/` (`ffmpeg`, `ffprobe`), plus optional Tauri sidecar names `binaries/ffmpeg-<triple>`.
2. Paths next to the running executable and common bundle layouts (`Resources/…`, `TAURI_RESOURCE_DIR`).
3. **`PATH`** via the `which` crate.

Populate the dev bundle from system FFmpeg:

```bash
./clipcraft/scripts/bundle-ffmpeg.sh
```

Do not commit large binaries; release CI should run the bundle script before `tauri build`. Packaged apps include `binaries/` via `bundle.resources` in `tauri.conf.json` (see `docs/FFMPEG.md`).

## Tauri commands (invoke)

| Command | Args | Returns |
|---------|------|---------|
| `ffmpeg_probe` | `{ path: string }` | `MediaProbe` |
| `ffmpeg_version_info` | — | `string` |
| `export_project` | `{ request: ExportRequest }` | `null` or error string |

### Types (JSON / Serde)

**`MediaProbe`**: `{ duration_secs, width?, height?, has_audio, has_video }`

**`ExportRequest`**: `{ clips, a1_mix?, v2_overlays?, transitions?, output_path, quality, sequence?, normalize_peak? }` — each V1 clip uses the full export wire shape; optional **`a1_mix`** entries place detached/standalone A1 audio on the collapsed timeline (`timeline_start_secs`, trim, gain/mute).

| `phase` (extra) | Meaning |
|---------|---------|
| `a1_mix` | FFmpeg amix pass for A1 clips after V1/V2 composite |

**`ExportProgress`** (event payload): `{ phase, current, total, message }`

| `phase` | Meaning |
|---------|---------|
| `starting` | Export queued, about to render segments |
| `segments` | Per-clip encode; `current` / `total` = segment index |
| `concat` | Merging segments |
| `done` | Success |

## Export events (frontend)

Listen with `@tauri-apps/api/event` (`listen`).

| Event | Payload | Notes |
|-------|---------|-------|
| `export-started` | `{ output_path, clip_count, quality }` | Fired once at start |
| `export-progress` | `ExportProgress` | **Primary** progress stream; unchanged contract |
| `export-finished` | `{ output_path }` | Fired after successful invoke |

On failure, `export_project` rejects with a string error; there is no `export-error` event yet.

Example (TypeScript):

```ts
import { listen } from "@tauri-apps/api/event";

await listen("export-progress", (e) => {
  const p = e.payload as { phase: string; current: number; total: number; message: string };
  // update UI
});
```

Existing helper: `onExportProgress` in `src/lib/tauri.ts`.