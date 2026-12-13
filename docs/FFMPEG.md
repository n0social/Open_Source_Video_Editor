# FFmpeg bundling (B-1.20-01)

ClipCraft uses **FFmpeg** and **ffprobe** for import probing and timeline export. The Rust layer (`clipcraft/src-tauri/src/ffmpeg.rs`) resolves them **bundled-first**, then falls back to **`PATH`**.

## Target layout (all platforms)

| Location | Purpose |
|----------|---------|
| `clipcraft/src-tauri/binaries/<target-triple>/ffmpeg` | Primary bundled encoder (`ffmpeg.exe` on Windows) |
| `clipcraft/src-tauri/binaries/<target-triple>/ffprobe` | Primary bundled probe |
| `clipcraft/src-tauri/binaries/ffmpeg-<target-triple>` | Optional Tauri sidecar-style names (also searched at runtime) |
| Tauri `bundle.resources` | Ships the `binaries/` tree into `$RESOURCE/` for packaged apps |

The compile-time triple comes from Cargo’s `TARGET` (exposed as `CLIPCRAFT_TARGET_TRIPLE` in `build.rs`). It must match the folder name produced by `clipcraft/scripts/bundle-ffmpeg.sh`.

Example triples: `x86_64-unknown-linux-gnu`, `x86_64-pc-windows-msvc`, `aarch64-apple-darwin`, `x86_64-apple-darwin`.

## Resolution order (runtime)

1. **Bundled** under `src-tauri/binaries/<target-triple>/` (dev / unbundled runs).
2. **Next to the executable** and common bundle layouts (`Resources/binaries/…` on macOS, `lib/clipcraft/binaries/…` on Linux).
3. **`TAURI_RESOURCE_DIR/binaries/<target-triple>/`** — populated from `bundle.resources` in `tauri.conf.json`.
4. **`PATH`** (`which ffmpeg` / `which ffprobe`).
5. **First-run wizard** (optional, post-V1.20) — persist a user-chosen path in app config.

See `bundled_binary_candidates()` in `ffmpeg.rs` for the exact search list.

## Populating binaries (`bundle-ffmpeg.sh`)

Release and local smoke builds copy FFmpeg into `src-tauri/binaries/<triple>/` before `tauri build`.

```bash
# Dev: copy ffmpeg + ffprobe from PATH (native host triple)
./clipcraft/scripts/bundle-ffmpeg.sh

# Cross-compile / CI: pass the same triple Cargo uses for the app build
TARGET=x86_64-pc-windows-msvc ./clipcraft/scripts/bundle-ffmpeg.sh

# Or pass the triple as the first argument
FFMPEG_SRC=/path/to/staged/bin ./clipcraft/scripts/bundle-ffmpeg.sh aarch64-apple-darwin
```

**Environment**

| Variable | Purpose |
|----------|---------|
| `TARGET` | Default triple when set (same as Cargo / `CLIPCRAFT_TARGET_TRIPLE`) |
| `CLIPCRAFT_TARGET_TRIPLE` | Override default triple when `TARGET` is unset |
| `CLIPCRAFT_FFMPEG_BUNDLE_MODE` | `from-path` (default) or `dry-run` |
| `FFMPEG_SRC` | Directory containing `ffmpeg` / `ffprobe` instead of `PATH` |
| `FFMPEG_DOWNLOAD_URL` | Reserved; not implemented — download in CI and set `FFMPEG_SRC` |

`tauri.conf.json` includes `"resources": ["binaries/"]` so anything under `src-tauri/binaries/` (for the built triple) is copied into the installer bundle.

## Build / CI notes

- **Dev / CI checks:** install FFmpeg from the OS package manager; bundling is optional for `cargo check` and unit tests (resolution falls back to `PATH`).
- **Release (B-1.20-08):** fetch or build LGPL/GPL-compliant static builds per OS, verify licenses, run `bundle-ffmpeg.sh` with the release `TARGET` triple, then `tauri build`.
- **HW encoders (B-1.20-02):** optional NVENC / QSV / VideoToolbox variants may need platform-specific FFmpeg builds; prefer one “balanced” LGPL build unless legal review approves more codecs.

## Licensing

Document third-party builds in `THIRD_PARTY.md` when bundling (LGPL/GPL depending on FFmpeg build flags). Do not commit large binaries to git; CI release jobs stage artifacts into `binaries/` immediately before the bundle step.

## Related build IDs

- **B-1.0-15 / B-1.0-16** — probe + export.
- **B-1.20-01** — bundle in installers (resolver + `bundle.resources`).
- **B-1.20-08** — multi-platform release workflow.