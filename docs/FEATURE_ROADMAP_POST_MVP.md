# Post-MVP feature roadmap (coordination brief)

**Integration branch (baseline):** `cursor/clipcraft-mvp-8a33` — **V1.20 ship polish** (`0.20.0`, roadmap through V1.19).  
**Purpose:** Sequential, PR-sized breakdown for post–V1.20 user-facing tracks Sky requested **one at a time** (Templates tab **removed from scope** — see §2).  
**Companion:** [`FEATURES.md`](./FEATURES.md) · [`BUILDSET.md`](./BUILDSET.md) · [`BUILD_QUEUE.md`](./BUILD_QUEUE.md)

---

## Recommended delivery order

| Order | Feature | Rationale |
|-------|---------|-----------|
| **1** | [Deep save / export UX](#3-deep-save--export-ux) | Finish persistence and delivery clarity before new authoring surfaces. Effects need users to trust Save vs Export. Unblocks B-1.2-03…07 and release gates without schema risk. |
| **2** | [Effects tab / FX badges](#1-effects-tab--fx-badges-real-ui) | `ClipEffectStub` and inspector chrome exist; speed already ships on Effects tab. Extends export graph incrementally; defers heavy GPU stacks. |

Sky’s “one-by-one” sequencing: **Save/Export → Effects**.

**Removed:** Starter **Templates** tab / bundled projects — not in product scope; stub UI deleted (`cursor/remove-templates-tab-8a33`). Historical research remains in [`research/templates.md`](./research/templates.md) only.

---

## 1. Effects tab / FX badges (real UI)

### Current MVP state (ships today)

| Area | What exists |
|------|-------------|
| **Inspector** | **Edit** tab: transform, color, video (opacity), PiP presets, audio, markers, sequence. **Effects** tab: [`InspectorEffectsTab.tsx`](../clipcraft/src/components/inspector/InspectorEffectsTab.tsx) — **clip speed / fit-to-fill only** (V1.18); hint that stacked filters and badges are deferred. **Transitions** tab: real cross-dissolve UI ([`InspectorTransitionsTab`](../clipcraft/src/components/inspector/InspectorTransitionsTab.tsx)), not a stub. |
| **Deferred copy** | [`InspectorDeferredStackTab.tsx`](../clipcraft/src/components/inspector/InspectorDeferredStackTab.tsx) — legacy stub copy still says “V1.14+”; product shipped V1.14 transitions on a separate tab. Effects stack UI was never wired. |
| **Schema** | [`clip-schema.ts`](../clipcraft/src/clip-schema.ts): `ClipEffectStub { id, kind, enabled? }` on clips; documented as **not rendered** for arbitrary stacks. Transform/color/video/speed **do** export. |
| **Rust** | [`clip_schema.rs`](../clipcraft/src-tauri/src/clip_schema.rs), [`ffmpeg.rs`](../clipcraft/src-tauri/src/ffmpeg.rs): `effects: Vec<ClipEffectStub>` on export DTO; default empty; no filter graph from stubs. |
| **Timeline** | No per-clip **FX** badge on clips (only e.g. `clip-audio-badge` on A1). |
| **Research** | [`docs/research/effects.md`](./research/effects.md) — Premiere/Resolve UX, FFmpeg order, phased GPU preview. |

### User-visible goals / acceptance criteria

- Select a **timeline** clip (program focus) → **Effects** tab shows a **reorderable list** of applied effects (minimum catalog: blur, sharpen, vignette, or explicit “Motion bundle” — pick 2–3 FFmpeg-real filters for v1 of this track).
- **Add / remove / enable** effects; drag to reorder; each row expands to parameters with reset-to-default.
- **Timeline clip** shows a compact **FX** badge (count or icon) when `effects.length > 0` or non-neutral speed (policy: badge for speed + stack).
- **Export** applies effects in list order after transform/color (document order in `CLIP_SCHEMA.md`).
- **Program preview** shows approximate result for enabled effects (CSS/filter or single-frame refresh — full parity optional).
- Persistence: effect list round-trips in **`.prj`** save/open.
- Accessibility: tab order, aria labels on stack rows, keyboard reorder (optional phase 2).

### Data model changes (`.prj`)

Extend clip `effects[]` from stub to **versioned effect instances**:

```json
{
  "id": "fx-uuid",
  "kind": "gaussian_blur",
  "enabled": true,
  "params": { "radius": 4 }
}
```

- Bump optional `schemaVersion` or clip `effectsSchema: 2` in [`oseproj.ts`](../clipcraft/src/oseproj.ts) with migration: legacy `{ id, kind }` → defaults for `params`.
- Catalog: ship `clipcraft/src/lib/effectCatalog.ts` (or JSON under `clipcraft/resources/effects/`) — **kind** → param schema + FFmpeg filter fragment builder.
- Do **not** break existing projects: unknown `kind` loads disabled with warning chip.

### UI surfaces (files to touch)

| Surface | Files |
|---------|--------|
| Effects stack UI | New `InspectorEffectsStack.tsx`, refactor `InspectorEffectsTab.tsx` (speed section + stack). |
| Remove / update stubs | `InspectorDeferredStackTab.tsx` (delete or repurpose for “advanced” only). |
| Inspector wiring | `InspectorPanel.tsx` |
| Timeline badges | `TimelineChrome.tsx`, `App.css` (badge next to clip label) |
| State | `App.tsx` / reducer: add effect ops `ADD_CLIP_EFFECT`, `UPDATE_EFFECT`, `REORDER_EFFECTS`, `REMOVE_EFFECT` |
| Preview | `clipTransformPreview.ts` pattern → `clipEffectsPreview.ts` (CSS `filter` mapping) |
| Export wire | `exportBuild.ts`, `timelineClipToExportWire` |

### Backend / FFmpeg scope

- **Phase A (MVP of feature):** Map catalog entries to per-segment `filter_complex` nodes (blur: `gblur`, sharpen: `unsharp`, vignette: `vignette`) chained after existing `eq`/transform in `ffmpeg.rs`.
- **Phase B:** Unify V1/V2 composite graph so effects run in consistent order on overlays.
- **Out of scope v1:** Blend modes beyond `normal`, optical flow, GPU preview shaders, third-party OFX.

### Suggested implementation phases (PR-sized)

1. **FX-01** — Effect catalog types + `.prj` serialize/deserialize with params (no UI).
2. **FX-02** — Inspector list UI (add/remove/toggle/reorder) + reducer; preview stub.
3. **FX-03** — Export one effect kind end-to-end (e.g. blur) + smoke test.
4. **FX-04** — Add 2 more kinds + timeline FX badge.
5. **FX-05** — Preview approximation + docs update `FEATURES.md`.

### Dependencies & risks

| Dependency | Notes |
|------------|--------|
| V1.18 speed | Already on Effects tab — define whether speed is list item #0 or separate section (recommend **separate section** above stack). |
| V1.14 transitions | Separate data model (`transitions[]`); do not merge into `effects[]`. |
| Color on Edit tab | Keep primary grade on Edit; Effects = stylistic stack per research decision. |

| Risk | Mitigation |
|------|------------|
| Export perf / graph complexity | Cap stack depth (e.g. 5); validate on export start. |
| Preview ≠ export | Status line disclaimer; tune one catalog at a time. |
| Schema drift | Catalog version in project file footer. |

---

## 2. Templates tab (starter projects) — **removed / out of scope**

**Status (2026-12-14):** Sky dropped starter-project templates from the editor scope. The media bin no longer exposes a **Templates** tab (`TemplatesTabPanel` deleted; `MediaBinPanel` is Project Media only). **Post-MVP-TPL**, **Agent-Templates**, and **B-TPL-*** build rows are cancelled in [`BUILD_QUEUE.md`](./BUILD_QUEUE.md).

Welcome screen was never wired for “from template”; no further welcome changes required.

Prior planning and competitor notes remain archived in [`research/templates.md`](./research/templates.md) for reference only — do not implement without an explicit product reopen.

---

## 3. Deep save / export UX

### Current MVP state (ships today)

| Area | What exists |
|------|-------------|
| **Save** | TopBar project menu: Open, Save, Save As ([`TopBar.tsx`](../clipcraft/src/components/layout/TopBar.tsx)). `Ctrl/Cmd+S` via shortcuts in `App.tsx`. Dirty dot on title. **No** Save on main toolbar. **No** unsaved guard on “Back to welcome”. |
| **Open / new** | Welcome hub new/open; `projectPath` tracked; save without path triggers Save As. |
| **Export** | Primary **Export** button → modal: quality, normalize peak, YouTube chapters ([`App.tsx`](../clipcraft/src/App.tsx) export dialog). Pick path via Tauri; progress events; banner with full path (V1.20 polish). |
| **Markers range** | In/out export range + chapters sidecar (V1.19). |
| **Deferred** | [`docs/debug/SAVE_EXPORT_FOLLOWUP.md`](./debug/SAVE_EXPORT_FOLLOWUP.md) — Save vs Export copy, autosave, recovery, recent list, format options. |
| **BUILDSET gap** | B-1.2-03 recent, B-1.2-04 relink, B-1.2-05 autosave, B-1.2-06 dirty confirm, B-1.2-07 editable title — **not** all landed on MVP tip. |

### User-visible goals / acceptance criteria

- **Terminology:** Menus, welcome, and shortcuts consistently say **Save project** (`.prj`) vs **Export video** (MP4 deliverable).
- **Unsaved changes:** Block or confirm when leaving editor (welcome), opening another project, or app close (Tauri `onCloseRequested`).
- **Recent projects:** Welcome + project menu list last N paths; validate file exists.
- **Relink:** On open, missing assets → dialog to pick replacements; update `.prj` paths.
- **Autosave (optional phase):** Timer + toggle; crash recovery file (pairs B-1.20-06).
- **Export UX:** Remember last export folder; show estimated duration/size hint; disabled state explains *why* (empty timeline); optional post-export “Reveal in folder”.
- **Title:** Editable project name in top bar → updates save document title.

### Data model changes (`.prj`)

- Optional top-level fields: `lastSavedAt`, `appVersionAtSave` (already may exist — verify in `oseproj.ts`).
- **Recent list:** `recent.json` in app data dir (not inside `.prj`) — array of `{ path, title, openedAt }`.
- **Autosave:** Sidecar `*.prj.autosave` or timestamped copies in cache dir; reference in app settings KV.
- No change required to clip schema for core save/export clarity.

### UI surfaces (files to touch)

| Surface | Files |
|---------|--------|
| TopBar / menus | `TopBar.tsx` — Export label tooltips; recent submenu; editable title |
| Welcome | `WelcomeScreen.tsx` — recent list; copy pass |
| Dialogs | New `UnsavedChangesDialog.tsx`, `RelinkMediaDialog.tsx` |
| Export | `App.tsx` export modal + `StatusBar.tsx` |
| Settings | About/settings for autosave toggle (future) |
| Tauri | `lib.rs` — window close handler; `reveal_in_folder` command |
| Shortcuts | Shortcuts registry — document Save vs Export |

### Backend / FFmpeg scope

- Export presets beyond H.264 MP4 (ProRes, audio-only) = **later** export train; document in modal as disabled roadmap.
- Autosave: filesystem only; no FFmpeg.

### Suggested implementation phases (PR-sized)

1. **SE-01** — Copy pass + shortcut legend (Save vs Export); export empty-state messages.
2. **SE-02** — Unsaved guard (welcome + open project + close app).
3. **SE-03** — Recent projects list (welcome + menu).
4. **SE-04** — Relink missing media on open.
5. **SE-05** — Editable project title + `lastExportPath` reveal-in-folder.
6. **SE-06** — Autosave + recovery (B-1.2-05, B-1.20-06).

### Dependencies & risks

| Dependency | Notes |
|------------|--------|
| Effects | Users need clear Save before long export experiments. |

| Risk | Mitigation |
|------|------------|
| Scope creep (codec matrix) | Keep SE focused on UX; codecs reference `FFMPEG.md` backlog. |
| Tauri path security | Validate recent paths stay user-accessible. |

---

## Coordinator checklist

- [ ] Land **V1.20** on `cursor/clipcraft-mvp-8a33` (done when this doc’s baseline SHA matches integration tip).
- [ ] Queue **SE** track first per table above; one agent per PR branch `cursor/post-mvp-se-*-8a33`.
- [ ] Optional git tag: see [`SHIP_V1.20.md`](./SHIP_V1.20.md) — **do not push tag** until Sky approves installer smoke.

*Last updated: 2026-12-14 — baseline commit documented in BUILD_QUEUE post-MVP section.*