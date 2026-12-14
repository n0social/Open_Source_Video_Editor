# V1.20 smoke checklist (RenderEdit Studio MVP)

Run on a build from `cursor/clipcraft-mvp-8a33` at **0.20.0** (or tagged `v0.20.0-mvp`).

## Build gates (CI / local)

- [ ] `cd clipcraft && npm ci && npm run build`
- [ ] `cd clipcraft/src-tauri && cargo check`
- [ ] Linux: `clipcraft/scripts/bundle-ffmpeg.sh` + `tauri build` (or rely on **linux-tauri-smoke** on PR)

## Desktop journey

- [ ] Launch app → **welcome** screen (logo + Start new / Open existing).
- [ ] **New project** → editor shell; footer shows `0.20.0 (MVP)`.
- [ ] **About** (⚙): version string matches package; FFmpeg line present in desktop build.
- [ ] Import media → clip on timeline; playhead transport works.
- [ ] Save project as `test.prj`; reopen from welcome or File menu.
- [ ] Set export **in/out** (program monitor `I` / `O`); export dialog shows range duration.
- [ ] Export → success banner “Export finished…”; footer shows last export filename.
- [ ] Optional: marker + “Write YouTube chapters sidecar” → `*_chapters.txt` beside output.

## Regression spot-checks

- [ ] Legacy `.oseproj` still opens.
- [ ] V2 / transitions / A1 export mix still present (no export errors on short sequence).

Sign-off: _______________ Date: _______________