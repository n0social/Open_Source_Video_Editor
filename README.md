# Open Source Video Editor

A lightweight **offline** desktop video editor — no ads, no watermarks, no required internet.

- **[Full buildset](docs/BUILDSET.md)** (V1.0–V1.20 implementation plan)
- **[Build order](docs/BUILD_ORDER.md)** (immediate V1.0 sprint)
- **[Feature list](docs/FEATURES.md)** (what we are building, by version)
- [Full product & design spec](docs/CLIPCRAFT_PRODUCT_SPEC.md)
- App source: [`clipcraft/`](clipcraft/) (temporary folder name; **product name TBD**)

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
- **Releases:** [`.github/workflows/clipcraft-release.yml`](.github/workflows/clipcraft-release.yml) builds Tauri installers on **Ubuntu, macOS, and Windows** when you push a `v*` tag (or via **Actions → ClipCraft Release → Run workflow**). Artifacts upload per OS; tagged runs open a **draft** GitHub Release with bundles attached. Unsigned builds (no Apple/Microsoft signing secrets). Installers still expect **FFmpeg on PATH** until **B-1.20-01** bundling lands — see [`docs/FFMPEG.md`](docs/FFMPEG.md).
- **FFmpeg:** development uses system `PATH`; installer bundling is documented in [`docs/FFMPEG.md`](docs/FFMPEG.md).

### Release notes (V1.0 train — in progress)

| Area | Shipped in repo |
|------|-----------------|
| **Platform** | Tauri 2 app, pinned Rust 1.94, PR CI (`clipcraft-ci.yml`) |
| **Shell** | Mockup layout (media / program+timeline / inspector), top bar, tabs, timeline chrome |
| **Editor wiring** | Import, append, trim, slice, lift delete, reorder, preview transport, MP4 export |
| **Release infra** | Multi-OS `clipcraft-release.yml` (tag or manual); **not** yet bundled FFmpeg in installers |

## Color palette

Confirmed UI colors: `#2C3333` · `#27374D` · `#526D82` · `#9DB2BF` (see spec §2.3).