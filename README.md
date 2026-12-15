# RenderEdit Studio

Open-source **offline** desktop video editor — no ads, no watermarks, no required internet. (GitHub repo slug is still [`Open_Source_Video_Editor`](https://github.com/n0social/Open_Source_Video_Editor) until renamed to **Open_source_software**.)

- **[Full buildset](docs/BUILDSET.md)** (V1.0–V1.20 implementation plan)
- **[Build order](docs/BUILD_ORDER.md)** (immediate V1.0 sprint)
- **[Feature list](docs/FEATURES.md)** (what we are building, by version)
- [Full product & design spec](docs/CLIPCRAFT_PRODUCT_SPEC.md)
- App source: [`clipcraft/`](clipcraft/) — **RenderEdit Studio** (folder name unchanged)
- Integration branch `cursor/clipcraft-mvp-8a33` is the legacy train name for MVP merges into `main`.

## Quick start

```bash
cd clipcraft
npm install
npm run tauri dev   # requires OS prerequisites + FFmpeg on PATH
```

Build the web UI only: `npm run dev`

### Toolchain & CI

- Rust is pinned in [`clipcraft/rust-toolchain.toml`](clipcraft/rust-toolchain.toml) (≥ 1.92 for Tauri 2.13; **1.94** with current plugins).
- Linux GTK/WebKit packages are required for `cargo check` / `tauri dev` — see [`clipcraft/README.md`](clipcraft/README.md).
- **CI:** [`.github/workflows/clipcraft-ci.yml`](.github/workflows/clipcraft-ci.yml) runs `npm run build` and `cargo check` on Ubuntu for `clipcraft/`.
- **Releases:** [`.github/workflows/clipcraft-release.yml`](.github/workflows/clipcraft-release.yml) builds Tauri installers on **Ubuntu, macOS, and Windows** when you push a `v*` tag (or via **Actions → RenderEdit Studio Release → Run workflow**). Each matrix job runs `bundle-ffmpeg.sh` before `tauri build` so **FFmpeg ships inside installers** (B-1.20-01). Artifacts upload per OS; tagged runs open a **draft** GitHub Release with bundles attached. Unsigned builds (no Apple/Microsoft signing secrets).
- **FFmpeg:** local dev uses system `PATH`; shipped builds bundle via [`docs/FFMPEG.md`](docs/FFMPEG.md) (dev vs ship table).

### Release notes (V1.0 train — in progress)

| Area | Shipped in repo |
|------|-----------------|
| **Platform** | Tauri 2 app, pinned Rust 1.94, PR CI (`clipcraft-ci.yml`) |
| **Shell** | Mockup layout (media / program+timeline / inspector), top bar, tabs, timeline chrome |
| **Editor wiring** | Import, append, trim, slice, lift delete, reorder, preview transport, MP4 export |
| **Release infra** | Multi-OS `clipcraft-release.yml` + bundled FFmpeg in installers (B-1.20-01) |

## Color palette

Confirmed UI colors: `#2C3333` · `#27374D` · `#526D82` · `#9DB2BF` (see spec §2.3).