# RenderEdit Studio (Open Source Video Editor)

Tauri 2 + React + TypeScript desktop app. See repo root [`README.md`](../README.md) for product context and [`docs/BUILDSET.md`](../docs/BUILDSET.md) for the implementation plan.

## Prerequisites

- **Node.js** 20+ (22 in CI)
- **Rust** — pinned in [`rust-toolchain.toml`](./rust-toolchain.toml) (currently **1.94**; Tauri 2.13 core supports ≥ 1.92, current plugins require ≥ 1.94)
- **FFmpeg** on `PATH` for local dev (`ffmpeg` + `ffprobe`). **Shipped installers** bundle FFmpeg via `bundle-ffmpeg.sh` + `tauri.conf.json` `bundle.resources` — see [`docs/FFMPEG.md`](../docs/FFMPEG.md).

### Linux (Tauri dev / `cargo check`)

```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev pkg-config
```

macOS and Windows: [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Quick start

```bash
npm install
npm run dev          # web UI only
npm run tauri dev    # full desktop app (needs OS deps + FFmpeg)
```

## Build & verify

```bash
npm run build
cd src-tauri && cargo check
```

## CI & release smoke

- **CI:** [`.github/workflows/clipcraft-ci.yml`](../.github/workflows/clipcraft-ci.yml) — `npm run build`, `cargo test`, and a **Linux `tauri build` smoke** (`.deb`) on **ubuntu-22.04**.
- **Tagged releases:** [`.github/workflows/clipcraft-release.yml`](../.github/workflows/clipcraft-release.yml) and [`docs/RELEASE.md`](../docs/RELEASE.md).

Local installer smoke (matches CI):

```bash
./scripts/bundle-ffmpeg.sh
./scripts/verify-bundled-ffmpeg.sh staged
npm run tauri build -- --bundles deb
./scripts/collect-bundle-artifacts.sh
./scripts/verify-bundled-ffmpeg.sh installer
```

## IDE

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)