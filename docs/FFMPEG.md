# FFmpeg bundling (prep for B-1.20-01)

ClipCraft uses **FFmpeg** and **ffprobe** for import probing and timeline export. Today the Rust layer resolves them from **`PATH`** (`clipcraft/src-tauri/src/ffmpeg.rs`). **B-1.20-01** ships binaries inside installers so new users do not configure PATH.

## Target layout (all platforms)

| Location | Purpose |
|----------|---------|
| `clipcraft/src-tauri/binaries/<target-triple>/ffmpeg` | Encoder invoked at runtime |
| `clipcraft/src-tauri/binaries/<target-triple>/ffprobe` | Probe on import |
| Tauri `bundle.resources` | Copy triple-specific folder into the app bundle |

Example triples: `x86_64-unknown-linux-gnu`, `x86_64-pc-windows-msvc`, `aarch64-apple-darwin`, `x86_64-apple-darwin`.

## Resolution order (planned)

1. **Bundled** binary next to the app / in resources (Tauri `resource_dir()`).
2. **PATH** (`which ffmpeg` / `which ffprobe`) — current behavior.
3. **First-run wizard** (optional, earlier than V1.20) — point to a user-installed copy and persist path in app config.

## Build / CI notes

- **Dev / CI:** install FFmpeg from the OS package manager; no bundling required for `cargo check` or `npm run build`.
- **Release (B-1.20-08):** download or build LGPL/GPL-compliant static builds per OS, verify licenses, run `clipcraft/scripts/bundle-ffmpeg.sh` (stub today), then `tauri build` with resources wired in `tauri.conf.json`.
- **HW encoders (B-1.20-02):** optional NVENC / QSV / VideoToolbox builds may use platform-specific FFmpeg variants; keep a single “balanced” bundled build for LGPL clarity unless legal review expands codecs.

## Licensing

Document third-party builds in `THIRD_PARTY.md` when bundling (LGPL/GPL depending on FFmpeg build flags). Do not commit large binaries to git; CI release jobs fetch artifacts into `binaries/` before bundle.

## Related build IDs

- **B-1.0-15 / B-1.0-16** — probe + export (PATH today).
- **B-1.20-01** — bundle in installers.
- **B-1.20-08** — multi-platform release workflow.