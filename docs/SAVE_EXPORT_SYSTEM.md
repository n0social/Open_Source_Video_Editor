# Save / export system (RenderEdit Studio)

Deep-dive for **Save project** (`.prj` persistence) vs **Export video** (FFmpeg MP4 deliverable).  
**Wave 1** merged to MVP; **Wave 2** (`cursor/save-export-wave2-8a33`) adds relink, autosave/recovery, and editable title.

**Related:** [`OSEPROJ.md`](./OSEPROJ.md) · [`FEATURE_ROADMAP_POST_MVP.md`](./FEATURE_ROADMAP_POST_MVP.md) §3 · [`debug/SAVE_EXPORT_FOLLOWUP.md`](./debug/SAVE_EXPORT_FOLLOWUP.md)

---

## Terminology

| User action | Persists | Format | Entry points |
|-------------|----------|--------|--------------|
| **Save project** | Timeline, bin, markers, settings | `.prj` JSON | Project menu, `Ctrl/Cmd+S`, Save As |
| **Export video** | Rendered media on disk | MP4 (H.264) | **Export video** button, export modal |

Export does **not** update the project file or clear the dirty flag.

---

## End-to-end flows

### Welcome → new project → edit → save → export → success

```mermaid
flowchart TD
  W[Welcome hub] -->|Start new project| E[Editor session]
  W -->|Open / Recent| L[Load .prj]
  L --> E
  E -->|Edits| D[projectDirty = true]
  D -->|Save / Save As| S[write_text_file .prj]
  S --> R[recent.json + clear dirty]
  E -->|Export video| X[pickExportPath → export_project]
  X --> Y[MP4 + optional chapters.txt]
  Y --> Z[Banner + Reveal in folder]
```

### Leaving the editor

```mermaid
flowchart TD
  A[Back to welcome / Open other / Window close] --> B{editor && dirty?}
  B -->|No| C[Proceed]
  B -->|Yes| U[Unsaved changes dialog]
  U -->|Save project| S[Save / Save As] --> C
  U -->|Don't save| C
  U -->|Cancel| H[Stay in editor]
  C --> W[Welcome / Open / destroy window]
```

---

## State model (frontend)

| State | Location | Meaning |
|-------|----------|---------|
| `appPhase` | `App.tsx` | `welcome` \| `editor` |
| `projectPath` | `App.tsx` | Absolute path to on-disk `.prj`; `null` until first Save As |
| `projectTitle` | `App.tsx` | `meta.title` in `.prj`; default **`Untitled`** until Save As may derive name from filename |
| `projectDirty` | `App.tsx` | `true` after any edit to timeline/bin/markers/range (suppressed during `REPLACE_PROJECT`) |
| `projectIoContext` | `App.tsx` | Snapshot passed to `project-io` on save |
| Export UI | `App.tsx` | Modal quality/options; `exporting`; last path in `prefs.json` (app data) |
| Recent | `recent.json` | Last 8 `{ path, title, openedAt }` in Tauri app data dir |

**Display title:** `displayProjectTitle(title, projectPath)` shows the filename stem when the meta title is still the default placeholder.

**Bin paths:** Stored as absolute paths in `.prj`; on open, `refreshAssetsFromDisk` re-probes reachable files. Missing files keep stale metadata until **relink** (Wave 2).

**Export in/out:** `sequence.exportIn` / `exportOut` in `.prj`; effective range computed in `effectiveExportRange` for modal copy and FFmpeg `range_*` args.

---

## Tauri IPC touchpoints

| Concern | Mechanism |
|---------|-----------|
| Read/write `.prj` | `read_text_file`, `write_text_file` |
| Save/Open dialogs | `@tauri-apps/plugin-dialog` (`pickOpenProjectPath`, `pickSaveProjectPath`, `pickExportPath`) |
| Export encode | `export_project` → emits `export-started`, `export-progress`, `export-finished` |
| Media probe | `ffmpeg_probe` (open + bin refresh) |
| App data (`recent.json`, `prefs.json`) | `read_app_data_file`, `write_app_data_file` |
| Recent validation | `path_exists` |
| Window close guard | `CloseRequested` → `app-close-requested` event; FE calls `destroy()` when allowed |
| Reveal export | `@tauri-apps/plugin-opener` `revealItemInDir` |
| Recovery autosave | `recovery-snapshot.json` via `read_app_data_file` / `write_app_data_file` |
| Compare restore vs disk | `path_modified_time_ms` + `prefs.lastProjectSaveAt` |

Implementation map:

- FE I/O: [`clipcraft/src/lib/project-io.ts`](../clipcraft/src/lib/project-io.ts), [`tauri.ts`](../clipcraft/src/lib/tauri.ts)
- Schema: [`clipcraft/src/oseproj.ts`](../clipcraft/src/oseproj.ts)
- Rust: [`clipcraft/src-tauri/src/commands.rs`](../clipcraft/src-tauri/src/commands.rs), [`lib.rs`](../clipcraft/src-tauri/src/lib.rs)

---

## Gaps vs target UX (numbered)

1. ~~No unsaved guard on welcome / open / quit~~ — **Wave 1**
2. ~~No recent projects on welcome / menu~~ — **Wave 1**
3. ~~Save vs Export copy easy to confuse~~ — **Wave 1** (labels, tooltips, export modal, shortcuts legend)
4. ~~No post-export reveal in folder~~ — **Wave 1**
5. ~~Default title until Save As~~ — **Wave 1** (display + title from filename on first save)
6. ~~Relink missing media on open~~ — **Wave 2** (`RelinkMediaDialog`, `UPDATE_ASSET`, bin path refresh)
7. ~~Autosave + crash recovery~~ — **Wave 2** (`recovery-snapshot.json` in app data; welcome restore dialog; pairs B-1.2-05)
8. ~~Editable project title in top bar~~ — **Wave 2** (inline edit → `meta.title` / Save; does not rename `.prj` on disk)
9. Export format matrix (ProRes, audio-only) — export train, out of SE scope
10. Estimated export size/duration in modal — optional polish
11. Save on main toolbar — intentionally menu/shortcut only

---

## Phased implementation (PR-sized)

| PR | ID | Scope |
|----|-----|--------|
| Done | SE-W1 | Unsaved dialog, close event, recent list, Save/Export clarity, reveal in folder, default title, last export folder |
| **This PR** | SE-W2 | Relink on open (B-1.2-04), autosave + recovery (B-1.2-05), editable title (B-1.2-07) |
| Later | SE-W3 | Export empty-state hints, estimated duration |

---

## Wave 1 files touched

- `App.tsx` — guards, recent, export success, close listener
- `WelcomeScreen.tsx`, `TopBar.tsx`, `UnsavedChangesDialog.tsx`
- `lib/recentProjects.ts`, `lib/appStorage.ts`, `lib/exportPrefs.ts`, `lib/projectTitle.ts`
- `src-tauri` — app data commands, `app-close-requested`

## Wave 2 files touched

- `RelinkMediaDialog.tsx`, `RecoveryRestoreDialog.tsx`
- `lib/autosaveRecovery.ts`, `lib/mediaRelink.ts`, `lib/projectSavePrefs.ts`
- `lib/project-io.ts` — missing bin detection on open
- `TopBar.tsx` — inline `meta.title` edit
- `App.tsx` — relink flow, autosave interval, recovery on welcome
- `src-tauri` — `path_modified_time_ms`

### Wave 2 limits (documented)

- One recovery snapshot per install (overwritten on each autosave while dirty).
- Autosave interval: 2 minutes; only while the editor is open and `projectDirty`.
- Recovery is cleared on successful **Save project**; discard clears the snapshot.
- Relink updates bin `path` + probe metadata; skipped items stay offline until relinked.

### Wave 3 — offline media in bin

- Bin cards with a missing `path` show an **Offline** badge (grayscale thumb); offline items are not draggable to the timeline.
- **Export** checks timeline source paths when the export dialog opens; if any file is missing, export is blocked with an error banner (relink or remove clips first).

---

*Last updated: 2026-12-14 — Wave 3 item 4 (`cursor/wave3-offline-media-8a33`).*