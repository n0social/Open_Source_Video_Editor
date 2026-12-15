# Button pass — 2026-12-14

**Base:** `origin/cursor/clipcraft-mvp-8a33` @ `13c1dde` (post PR #46 merge)  
**Phase A:** Static inventory of `clipcraft/src` chrome  
**Phase B:** `npm run build` OK; Vite preview @ `127.0.0.1:4173` + Playwright clicks (no Tauri / no real import-export)  
**Stub reference:** [`docs/UI_STUBS.md`](../UI_STUBS.md), [`InspectorDeferredStackTab.tsx`](../../clipcraft/src/components/inspector/InspectorDeferredStackTab.tsx)

## Summary stats

| Metric | Count |
|--------|------:|
| Interactive controls inventoried | **62** |
| Wired (handler does real editor / IO work) | **44** |
| Intentional stubs (`disabled` or roadmap copy) | **16** |
| Deprecated shell (`Toolbar.tsx`) | **2** (not mounted) |
| Playwright smoke checks (browser) | **14** passed |
| P1 broken (wrong handler / crash) | **0** shipped on base |
| P1 gated on desktop-only IO | **0** (banners OK) |
| Fix candidate on branch | **1** — export when timeline is gaps-only → [`cursor/button-pass-fixes-8a33`](https://github.com/n0social/Open_Source_Video_Editor/tree/cursor/button-pass-fixes-8a33) @ `aac6ed7` |

## Inventory

**Wired?** `yes` = functional when preconditions met; `stub` = disabled or read-only by design; `desktop` = wired but requires Tauri (`isTauri()`).  
**Test** `code` = handler traced in source; `browser` = clicked in Vite preview; `—` = needs desktop + media.

| Area | Control | Wired? | Test result | Notes |
|------|---------|--------|-------------|-------|
| TopBar | Project menu toggle | yes | browser | Opens Open/Save/Save as |
| TopBar | Open project… | desktop | browser | Banner if not Tauri; `openProjectFromDialog` |
| TopBar | Save project | desktop* | — | `saveProject` — needs path or save-as flow |
| TopBar | Save project as… | desktop* | — | `saveProjectAs` |
| TopBar | Export | desktop | browser | Opens export modal; blocks empty timeline on base |
| TopBar | Settings ⚙ | stub | browser | Info banner “coming soon” |
| TopBar | Help ? | yes | browser | `window.open` → `HELP_DOCS_URL` (not shortcut overlay) |
| TopBar | Banner dismiss × | yes | browser | Clears banner |
| Export dialog | Backdrop | yes | — | Closes dialog |
| Export dialog | Quality select | yes | code | Updates `quality` state |
| Export dialog | Normalize peak checkbox | yes | code | Updates `exportNormalizePeak` |
| Export dialog | Cancel | yes | — | Closes dialog |
| Export dialog | Choose location… | desktop | — | `runExport` → `pickExportPath` + `exportTimeline` |
| Import dialog | Destination radios | yes | code | timeline vs bin |
| Import dialog | Cancel | yes | — | Closes |
| Import dialog | Choose files… | desktop | browser | Confirms → `pickMediaFiles` |
| MediaBin | Project Media tab | yes | browser | Switches tab |
| MediaBin | Templates tab | stub | browser | `TemplatesTabPanel` decorative cards |
| MediaBin | Import + | desktop | browser | Opens import dialog (timeline) |
| MediaBin | Import ⊕ (bin only) | desktop | — | Import dialog `bin` destination |
| MediaBin | Media cards | yes | — | Select + drag when assets exist; placeholders disabled |
| SourceMonitor | Panel focus | yes | code | `SET_ACTIVE_MONITOR` source |
| SourceMonitor | Transport (all) | yes | code | Same as program; disabled if no asset |
| ProgramMonitor | Panel focus | yes | code | `SET_ACTIVE_MONITOR` program |
| ProgramMonitor | Transport play/skip/shuttle | yes | browser | Play disabled when `duration <= 0` |
| TransportBar | Fit ▾ / Layout / Theater | stub | code | `disabled` — no handlers |
| TimelineChrome | Select / Hand / Razor / Ripple | yes | browser | `SET_TIMELINE_TOOL` |
| TimelineChrome | Crop / Text / Link | stub | browser | `disabled`, “coming soon” title |
| TimelineChrome | 16:9 ▾ / Full ▾ | stub | code | `disabled` |
| TimelineChrome | V1 clip / gap buttons | yes | — | Select; razor split via `onSliceAtTime` |
| TimelineChrome | Clip context menu → Replace | yes | code | `REPLACE_SOURCE_IN_SELECTED_CLIP` + `clipId` |
| TimelineChrome | A1 expand ▾/▸ | yes | code | `SET_A1_TRACK_EXPANDED` |
| TimelineChrome | A1 Solo S | yes | code | `SET_A1_SOLO` |
| TimelineChrome | Track lock / V2 A2 eye-mute | stub | code | `disabled` per UI_STUBS / V1.16+ |
| TimelineChrome | Zoom slider | yes | code | `SET_TIMELINE_ZOOM` |
| TimelineChrome | Delete mode select | yes | code | `localStorage` via `editorPrefs` |
| TimelineChrome | Snapping checkbox | yes | browser | `SET_SNAP_ENABLED` |
| TimelineChrome | Split at playhead | yes | code | `SPLIT_AT_PLAYHEAD`; hidden in razor mode |
| TimelineChrome | Timeline scrub click | yes | code | `onScrub` on lane |
| Inspector | Edit / Effects / Transitions tabs | yes | browser | Effects/transitions = deferred stack stub |
| Inspector | Detach audio to A1 | yes | code | `DETACH_AUDIO` when eligible |
| Inspector | Close all gaps (ripple) | yes | code | `CLOSE_ALL_GAPS` on gap selection |
| Inspector | Trim in/out inputs | yes | code | `UPDATE_CLIP` when `canEditClip` |
| Inspector | Move earlier / later | yes | code | `MOVE_CLIP` |
| Inspector | Split at playhead | yes | code | Same as timeline footer |
| Inspector | Lift / Ripple delete | yes | code | `DELETE_CLIP` + `defaultDeleteMode` |
| Inspector | Transform / Video sliders | stub | code | `StubSlider` disabled per UI_STUBS |
| Inspector | Color sliders | yes | code | Live `clip.color` (`ClipColorSection`) |
| Inspector | Audio gain / mute | yes | code | V1/A1 linked mix when gate open |
| Inspector | Effects / Transitions body | stub | browser | `InspectorDeferredStackTab` copy only |
| ShortcutOverlay | Close | yes | browser | `?` toggles overlay (`shortcuts.ts`) |
| ShortcutOverlay | Backdrop | yes | browser | `onClose` |
| StatusBar | — | n/a | — | Display-only (timecode, FFmpeg label) |
| Keyboard | Global shortcuts | yes | code | Blocked when modal open / typing in inputs |

\*Save requires Tauri for native dialogs but is not gated by `isTauri()` in `App` — failures surface as error banners in browser.

## P1 issues

| ID | Control | Severity | Status |
|----|---------|----------|--------|
| EXP-GAP-01 | TopBar **Export** with timeline containing only **gaps** (no V1 clips) | P1 logic | **Fixed** on `cursor/button-pass-fixes-8a33` (`aac6ed7`) — use `timelineClipsOnly()` for guards; base still allows dialog with “0 clips” |

No other P1 broken buttons on base: stubs are visibly disabled; desktop IO shows explicit banners instead of throwing.

## Phase B limits

- No `npm run tauri dev` in this VM run (preview-only).
- Import, export, and project open need desktop + FFmpeg — validated via code + desktop-gate banners in browser.
- Help (`?` icon) opens docs URL; keyboard `?` opens shortcut overlay (both intentional).

## Related

- Prior debug pass: [`DEBUG_PASS_2026-12-14.md`](DEBUG_PASS_2026-12-14.md)