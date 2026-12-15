# RenderEdit Studio — V1.20 ship notes (MVP integration)

**Integration branch:** `cursor/clipcraft-mvp-8a33` (includes merged `cursor/wave3-integration-8a33` for CI/test builds; app dir remains `clipcraft/`)  
**App version:** `0.20.0` (MVP slice through feature roadmap **V1.19**)  
**Suggested Git tag:** `v0.20.0-mvp` or `v0.20.0`

RenderEdit Studio is the product name; the codebase lives under `clipcraft/` (crate id unchanged). “ClipCraft” is a deprecated codename.

## What ships in this slice

- **Welcome hub** — new project / open `.prj` (legacy `.oseproj` loads).
- **Full basics roadmap V1.0–V1.19** on the integration branch: source monitor, projects, timeline tools, audio, V2/titles/transitions, PiP, speed, markers, export in/out, optional YouTube chapters sidecar.
- **Bundled FFmpeg** in Linux CI smoke and release workflow paths ([`FFMPEG.md`](./FFMPEG.md), B-1.20-01).
- **Release automation** — [`clipcraft-release.yml`](../.github/workflows/clipcraft-release.yml) matrix on `v*` tags.

## V1.20 polish in this release

| Item | Notes |
|------|--------|
| Version bump | `0.20.0` in `package.json`, `tauri.conf.json`, `Cargo.toml` |
| About dialog | Settings (⚙) → version, FFmpeg line, doc links |
| Status footer | App version label + last export summary |
| Export copy | Clear “Export finished” banner with full path |
| Smoke checklist | [`debug/V120_SMOKE_CHECKLIST.md`](./debug/V120_SMOKE_CHECKLIST.md) |
| Tag helper | [`../clipcraft/scripts/tag-mvp-release.sh`](../clipcraft/scripts/tag-mvp-release.sh) |

## Deferred (post–V1.20 / V2)

Per [`FEATURES.md`](./FEATURES.md): hardware encode paths, proxy media, undo depth preference, a11y pass, crash recovery autosave, keyboard map PDF, Effects tab, Templates content, save/export UX deep dive.

## Optional Train A tag (BUILD_QUEUE **1c**)

Coordinator may add an integration note tag without publishing installers:

```bash
git checkout cursor/clipcraft-mvp-8a33
git pull
git tag -a v0.20.0-mvp -m "RenderEdit Studio MVP — V1.0–V1.19 + V1.20 ship polish"
git push origin v0.20.0-mvp
```

Then watch **RenderEdit Studio Release** for draft artifacts. Publish after [`V120_SMOKE_CHECKLIST.md`](./debug/V120_SMOKE_CHECKLIST.md) passes on one platform.

## CHANGELOG excerpt

### 0.20.0 — 2026-12-14

- Rebrand to **RenderEdit Studio**; `.prj` project files; welcome screen and logo.
- **V1.19:** sequence markers, program in/out export range, chapters `.txt` sidecar.
- Ship polish: about dialog, footer version, export success messaging, release docs.

Prior versions are tracked in git history and [`FEATURES.md`](./FEATURES.md) checkboxes (V1.0–V1.18).