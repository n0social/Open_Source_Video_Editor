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

## Color palette

Confirmed UI colors: `#2C3333` · `#27374D` · `#526D82` · `#9DB2BF` (see spec §2.3).