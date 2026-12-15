# Full functionality scan — RenderEdit Studio (clipcraft)

**Date:** 2025-12-15 (UTC)  
**Agent branch:** `cursor/debug-functionality-scan-8a33` (from `origin/cursor/wave3-integration-8a33`)  
**Review SHA:** `60cb85b63c8a09004bc54778bdc7b3c658efe788` (`fix: share AudioContext in stereo peak meter`)  
**Do not merge:** documentation-only pass.

## Scope & branch context

| Item | Detail |
|------|--------|
| Base train | `cursor/wave3-integration-8a33` (save/export wave 3 integration + V1.x editor features) |
| **Not** on this SHA | `cursor/effects-pack1-8a33` (`ac7db3c`), `cursor/fx-vs-transition-semantics-8a33` (`e16ce27`), `cursor/settings-faq-8a33` |
| Product name | RenderEdit Studio (`clipcraft/` folder) |
| Roadmap source | [`docs/FEATURES.md`](FEATURES.md), stubs: [`docs/UI_STUBS.md`](UI_STUBS.md) |

## Environment & commands

| Item | Value |
|------|--------|
| OS | Linux (Cursor Cloud Agent) |
| `DISPLAY` | `:1` (X11 available) |
| Node | v22.24.0 |
| Rust | 1.100.1 |
| FFmpeg | 6.1.1 (`/usr/bin/ffmpeg`; release build bundles per-platform binaries in CI/smoke) |

```bash
cd clipcraft && npm ci && npm run build          # pass
cd clipcraft/src-tauri && cargo test             # 19 passed
DISPLAY=:1 npm run tauri build                   # pass (release binary + bundles)
DISPLAY=:1 ./src-tauri/target/release/clipcraft    # process launched; xdotool found RenderEdit window IDs
```

**Runtime depth:** Full scripted GUI journey (import → edit → export file on disk) was **not** repeated end-to-end in this pass. Evidence combines: release app launch on `:1`, prior smoke docs, Rust export tests, and static wiring review. Test clips were generated locally under `clipcraft/test-media/` (gitignored / not shipped).

**Static audit method:** `rg` across `clipcraft/src` for `stub`, `coming soon`, `disabled`, inspector/tab components; traced Tauri `invoke` paths in `lib/tauri.ts` / `src-tauri`; cross-checked [`FEATURES.md`](FEATURES.md) checkboxes vs code.

---

## Works

### 1. Welcome & project shell

1. App opens on **Welcome** (`WelcomeScreen.tsx`): title, logo, **Start new project**, **Open existing project…**
2. Desktop: `.prj` open dialog from welcome; legacy `.oseproj` still parsed (`oseproj.ts`).
3. **Recent projects** list renders when `recentProjects` has entries (`lib/recentProjects.ts`, welcome + project menu).
4. **Start new** enters editor shell (`appPhase` welcome → editor); **Close to welcome** via top bar when wired.
5. Browser/vite-only mode shows `desktopOnly` hints (no open/export without Tauri).

### 2. Import & media bin

1. **Ctrl/Cmd+I** import to timeline; bin-only import path exists (`App.tsx` import dialog).
2. Multi-file video formats per FEATURES (MP4, MOV, MKV, WebM, AVI, M4V); audio-only WAV/MP3/AAC/FLAC on A1.
3. **ffprobe** via Tauri `ffmpeg_probe` — duration, resolution, audio flag.
4. Bin click/double-click loads **source monitor** (`SourceMonitor.tsx`, `MediaBinPanel.tsx` — not placeholder cards once assets exist).
5. Decorative **placeholder grid** only when bin is empty (`MediaBinPanel` `PLACEHOLDER_ITEMS`).
6. Drag bin asset → V1 / V2 / A1 drop handlers on timeline (`TimelineChrome`).

### 3. Source monitor & three-point editing (implemented; roadmap doc stale)

1. Source panel left of program (`EditorLayout`, `SourceMonitor`).
2. Transport + scrub on source; separate source playhead vs program (`useEditor.ts`).
3. **I / O** mark in/out on source (`SET_SOURCE_MARK_IN` / `OUT`).
4. **Insert** `,` and **overwrite** `.` at playhead (`sourceTimelineEdit.ts`, shortcuts).
5. Marked subclip range applied when placing from source (`placeClipOnTimeline`).
6. Append / at-playhead placement modes for bin drops.

### 4. Timeline edit modes & tools

1. **Selection** — select clips/gaps; drag **trim handles** (`TimelineChrome`, `canEditClip` gate).
2. **Razor** — split at click / playhead (**C**); snap **S** (`timeline` + shortcuts).
3. **Hand** — pan timeline (middle-mouse).
4. **Ripple trim** mode — ripple in/out edits (`applyRippleTrimIn/Out`).
5. **Rolling edit** at cuts between two clips.
6. **Slip** / **slide** tools with handle limits and undo checkpoints on drag end.
7. **Lift** vs **ripple delete**; gap blocks; close-all-gaps (`timelineDelete.ts`).
8. **Replace** / **ripple overwrite** from source selection (context / shortcuts).
9. Move clip earlier/later; numeric trim in inspector when gate open.
10. **Text** tool — add title clip on V2 at click time.
11. Track **V1 / V2 / A1** live; **A2** header row is visual-only (`disabled` `TrackHeader`).
12. **V1/V2 hide & lock** toggles persisted in `.prj` and honored for drops/edits (`videoTrackFlags`).

### 5. Playback, transport & meters

1. Program **play/pause**, scrubber, timecode (`ProgramMonitor`, `TransportBar`).
2. **JKL** shuttle with speed steps (`shortcuts.ts`, `SHUTTLE_SPEED_STEPS`).
3. Frame step ←/→ (Shift ×5); Home/End sequence bounds.
4. **Stereo peak meter** on program playback (shared `AudioContext` after `60cb85b`).
5. **Solo A1** mutes V1 bed and plays A1 elements (`ProgramMonitor`).
6. Bin preview vs timeline edit gate: trim/color need program focus + timeline selection (`editGate.ts`).

### 6. Inspector — Edit (color, audio, transform, video)

1. **Transform** — position, scale, rotation; **PiP presets** on V2 (`ClipTransformSection`).
2. **Color** sliders live — preview CSS filter on program (`clipColorCssFilter`); export color chain in `ffmpeg.rs`.
3. **Video** — opacity previews; stored on clip; export applies opacity filter fragments.
4. **Per-clip gain**, mute; A1 mirror for linked clips; export `volume=` / `a1_mix` path.
5. **Normalize peak** optional on export (`loudnorm` post-pass).
6. Sequence settings — resolution, fps, safe margins (`sequenceSettings`, inspector sequence section).

### 7. Effects tab (speed / duration — not Effects Pack 1)

1. **Effects** inspector tab wires **ClipSpeedSection** (50–200%, maintain pitch, fit-to-fill from source marks).
2. Speed / rotation export via FFmpeg `setpts` / `atempo` / `transpose` (covered by Rust tests and export wire).

### 8. Transitions (V1.14 cross dissolve)

1. **Cross dissolve** between adjacent V1 clips — default 12 frames (`transitions.ts`).
2. Timeline **fade blocks**; select, drag-resize duration; inspector **Transitions** tab add/update/remove.
3. Serialize `timeline.transitions` in `.prj` (`oseproj.ts`).
4. Export: segment merge + `xfade` video + `acrossfade` audio (`merge_pair_with_xfade` in `ffmpeg.rs`).
5. Prune transitions when clips no longer adjacent (`pruneTransitionsToTimeline`).

### 9. Export & guards

1. Export requires Tauri desktop; empty timeline blocked (`canExportTimeline`).
2. **Offline media** guard blocks export with banner (`offlineMedia.ts`, `guardOfflineTimelineForExport`).
3. **Save before export** when project dirty (`saveBeforeExportOpen`, `UnsavedChangesDialog`).
4. Export dialog: quality presets (CRF / scale); progress events; MP4 output path picker.
5. **Export in/out** range; duration shown; **stale range** forces re-confirm after in/out change while dialog open (`exportRangeSnapshot.ts`).
6. **Selection-only** export when in/out set.
7. Optional **YouTube chapters** sidecar from markers (`youtubeChaptersText`).
8. V2 overlays, PiP padding, text burn-in, transitions path in export pipeline (Rust integration tests).

### 10. Save, dirty state, recovery, relink

1. **Save / Save as** `.prj` JSON; dirty flag in title bar / unsaved prompts.
2. **Unsaved changes** on close / exit / welcome return.
3. **Recovery autosave** interval in **About** dialog (gear) → app-data `recovery-snapshot.json` (`autosaveRecovery.ts`).
4. Offer restore when recovery newer than last disk save.
5. **Relink** missing assets on open; per-file relink + **batch folder** relink (`RelinkMediaDialog`, `mediaRelink.ts`).
6. Offline bin badges; export blocked until relink or clip removal.
7. `exportInterrupted` recovery hint (`exportPrefs.ts`).

### 11. Settings, help, about (partial vs `settings-faq` train)

1. **About** (⚙): version `0.20.0`, FFmpeg label, links to release notes + FEATURES on GitHub.
2. **Recovery autosave** select persisted (`projectSavePrefs.ts`).
3. **?** opens **keyboard shortcuts** overlay (`ShortcutOverlay.tsx`) — not a FAQ document.

### 12. Markers & chapters

1. Add/edit/delete **sequence markers** (`SequenceMarkersSection`).
2. Pins on timeline ruler; go-to marker.
3. Export range **I/O** bars tied to export range state.
4. Chapter `.txt` export optional checkbox in export dialog.

### 13. PIP, titles, second track

1. **V2** clips over V1; place on top shortcut; composite export with `overlay=` chain.
2. **PiP presets** + numeric transform; transparent pad in overlay segments (Rust test `overlay_segment_video_filter_chain_pip_uses_transparent_pad`).
3. **Text clips** on V2 — font/size/color/alignment; `drawtext` export path.
4. Clip duration by trim on timeline.

---

## Does not work / partial

Severity: **P0** blocker · **P1** major · **P2** moderate · **P3** minor / doc-only.

### Effects Pack 1 — **not on this branch** (P1 for Sky FX milestone)

1. Branch `cursor/effects-pack1-8a33` is **not merged** into `wave3-integration` at `60cb85b`.
2. `ClipEffectStub` exists in schema (`clip-schema.ts` / `clip_schema.rs`) but export always sends empty `effects: Vec::new()` defaults; **no FFmpeg effect filters** wired in `ffmpeg.rs` on this SHA.
3. `InspectorEffectsTab` copy states stacked filters are roadmap; only **speed** UI present.
4. No timeline **FX badge**, `InspectorEffectsStack`, or `effectCatalog.ts` on this SHA.
5. **Evidence:** `git log HEAD..origin/cursor/effects-pack1-8a33` → `ac7db3c feat(clipcraft): Effects Pack 1…`.

### Transitions — preview & semantics (P2)

1. **Program monitor does not preview** dissolve (no transition/blend code in `ProgramMonitor.tsx`); crossfade is **export-time only**.
2. `cursor/fx-vs-transition-semantics-8a33` (docs clarifying per-clip FX vs cut transitions) **not merged** — risk of user confusion until FX pack lands.
3. Only **cross dissolve** type; no transition library store (matches FEATURES V1.14).

### Video blend modes on export (P2)

1. Inspector exposes multiply/screen/overlay (`ClipVideoSection`); UI hint admits non-normal modes are **stored only**.
2. `ffmpeg.rs` reads `blend_mode` on `ExportClip` but **never applies** it in filter graphs — V2 uses `overlay=` with opacity only.
3. **Evidence:** `rg blend_mode ffmpeg.rs` → field + defaults only; composite uses `overlay=0:0`.

### Settings / FAQ train (P2)

1. Dedicated **Settings** dialog, **FAQ** (`docs/FAQ.md`), `?` → open FAQ in browser, export defaults in `prefs.json` live on `cursor/settings-faq-8a33` — **not on this SHA**.
2. This build collapses recovery autosave into **About**; no separate FAQ surface.
3. **Evidence:** `git show origin/cursor/settings-faq-8a33 --stat` → `SettingsDialog.tsx`, `docs/FAQ.md`.

### Timeline / track stubs (P3)

1. **Crop** tool button shows **(coming soon)** — disabled (`TimelineChrome` `isCoreTool` excludes `crop`).
2. **A2** track header is disabled/muted stub; no audio edits on A2.
3. Track header aria still says **(stub)** for some visibility/mute affordances on non-solo controls (`TimelineChrome` ~1294–1328) though V1/V2 hide/lock are wired — labeling drift.

### Preview vs export gaps (P2–P3)

1. **LUT / Look** select disabled post-V1.20 (`ClipColorSection`).
2. **Waveforms:** placeholder strip when peaks unavailable (`WaveformStrip`, `useAudioPeaks` browser comment); desktop uses FFmpeg cache when probed.
3. **Thumbnails:** placeholder until cache fills (`clip-thumb--placeholder`).
4. Normalize peak on **video-only / all-muted** export may still fail at `loudnorm` (carried from [DEBUG_PASS_2026-12-14](debug/DEBUG_PASS_2026-12-14.md) **D-14-02**).

### Documentation drift (P3)

1. [`FEATURES.md`](FEATURES.md) still marks **V1.1** source monitor / insert-overwrite and **V1.2** recent/autosave/relink as `[ ]` while code implements them (sections above).
2. `INTERFACES.md` / `UI_STUBS.md` describe Effects/Transitions tabs as stack placeholders — accurate for transitions UI, accurate for FX on this SHA, will change when Pack 1 merges.

### V1.20 roadmap items still open (P3 — by design)

Per FEATURES § V1.20: hardware encode, proxy media, undo depth pref, a11y pass, crash recovery **from autosave** (recovery snapshot exists; full crash story not verified here), keyboard PDF.

### Runtime verification gap (P3 process)

1. No fresh recording of import→export with `clipcraft/test-media` on this agent (no screenshot tool in VM; file dialogs not automated).
2. **Mitigation:** `cargo test` includes timeline export with FFmpeg; app window confirmed running on `:1`.

---

## Coordinator summary

| Area | Status on `60cb85b` |
|------|---------------------|
| Welcome / projects / recent | Works (desktop) |
| Import / bin / source / IO edits | Works |
| Timeline tools V1.4–V1.12 + text | Works (crop stub) |
| Playback / JKL / meters / solo A1 | Works |
| Edit color / audio / transform / opacity | Works (LUT stub; blend export partial) |
| **Effects Pack 1** | **Absent** — merge `effects-pack1` |
| Transitions | Works export + UI; no program preview |
| Export guards / range / offline / save-first | Works |
| Save / dirty / recovery / relink | Works |
| Settings / FAQ | Partial — About + shortcuts; FAQ train not merged |
| Markers / chapters / in-out export | Works |
| PIP / speed / titles / V2 | Works |

**Recommended next merges for Sky:** `effects-pack1-8a33`, then `fx-vs-transition-semantics-8a33` and `settings-faq-8a33`; re-run this scan after integration.

**Index:** Prior passes in [`DEBUG_REPORT.md`](DEBUG_REPORT.md).