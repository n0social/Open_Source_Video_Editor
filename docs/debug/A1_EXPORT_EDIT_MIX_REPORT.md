# A1 export / Edit tab / selection — agent report (Sky)

Branch: `cursor/a1-export-edit-mix-8a33` (base `cursor/clipcraft-mvp-8a33`)

## Selection model (how `selectedClipId` works)

RenderEdit Studio uses a **single** timeline selection id, not separate V1/A1 ids.

| Concept | Behavior |
|--------|----------|
| **`selectedClipId`** | Set by `SELECT_CLIP` when you click a block on V1, V2, A1, or a gap. Cleared on transition-only select (`SELECT_TRANSITION`). |
| **V1 / V2 video** | `useEditor` resolves `selectedClip` by finding the id in `v2Clips` then `clips` (`isTimelineClip`). Inspector trim/color/transform apply when **program monitor is active** (`activeMonitor === "program"`) — see `canEditClip` in `editGate.ts`. |
| **A1 audio** | Same id is looked up in `a1Clips` → `selectedA1Clip` (`isA1Clip`). Linked rows share the V1 clip’s audio mix via `linkedVideoClipId`; **standalone / detached** rows use `UPDATE_A1_CLIP`. |
| **Timeline click** | Each track’s blocks call `onSelect(item.id)` (A1 included). Click does **not** auto-focus program; focus comes from prior program interaction or edits that call `focusProgram`. |
| **Edit gate** | `canEditTimelineSelection` = program + any selected id (delete, A1 trim, gap close). `canEditClip` = program + selected **video** clip (V1 trim, color, ripple tools). Source monitor selection clears timeline selection and sets `activeMonitor: "source"`. |

**Highlighting:** V1/V2/gaps use `.clip-block.selected` / `.clip-block-wrap--selected`. A1 now adds `.clip-block-wrap--audio.clip-block-wrap--selected` styles so green audio clips get a clear accent ring (previously mostly z-index only).

## What shipped

### 1) Export — A1 in the mix
- `exportBuild.ts`: primary clips from V1 (detached → `audio_muted` on V1 bed) or **A1-only** when V1 is empty; `a1_mix` for standalone/detached A1 at collapsed timeline offsets.
- `exportTimeline(..., a1Track, ...)` sends `a1_mix` on `export_project`.
- Rust: `ExportA1MixClip`, post-composite `mix_a1_clips_on_export` (amix + optional `tpad` when A1 runs past V1 length).
- Export gate: `canExportTimeline(v1, a1)` (audio-only sequences allowed).

### 2) Edit tab — audio vs video inspector
- **V1 video:** Color / Transform / Video (`InspectorStubSections`) + split A/V + Audio + trim actions (unchanged intent).
- **A1 standalone / detached:** `InspectorA1ClipSection` (trim + remove) + **Audio** section — no color grading.
- **Linked A1:** short hint + audio mix (edits V1 clip mix); select V1 for picture.

### 3) Small fixes
- `DELETE_CLIP` on A1-only selection uses `isA1Clip` (was wrongly `isTimelineClip`).

## Files touched (main)

| Area | Files |
|------|--------|
| Export FE | `clipcraft/src/lib/exportBuild.ts`, `lib/tauri.ts`, `App.tsx` |
| Export BE | `src-tauri/src/ffmpeg.rs`, `commands.rs`, `README.md` |
| Inspector | `InspectorPanel.tsx`, `InspectorA1ClipSection.tsx` |
| UX | `App.css` (A1 selection ring) |
| Docs | `docs/FEATURES.md`, `docs/debug/DEBUG_PASS_2026-12-14.md`, this report |

## Tests run
- `npm run build`
- `cargo test` (in `clipcraft/src-tauri`)

## Suggested PR

**Title:** `feat(export): mix standalone A1 audio; Edit tab audio inspector`

**Body:**
- Export: `a1_mix` wire + FFmpeg amix; A1-only export path; mute V1 bed when audio detached
- Inspector Edit tab: video color vs A1 audio UX; A1 trim controls
- Stronger A1 selection highlight; document single `selectedClipId` model
- Updates FEATURES + DEBUG D-14-01

**Known limits (unchanged):** V1 export still **collapses gaps** on the video bed; A1 mix offsets use the same collapsed index model when V1 has clips. Full gap-aware export remains future work.