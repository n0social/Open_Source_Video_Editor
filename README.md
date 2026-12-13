# Open Source Video Editor

A lightweight **offline** desktop video editor — no ads, no watermarks, no required internet.

- **[Build order](docs/BUILD_ORDER.md)** (what we implement first)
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