# Extensive debug — 2026-12-13

**Integration branch:** `cursor/clipcraft-mvp-8a33`  
**Post-merge:** PR #25 → merge commit `a6bc601` (B-0-02 / Wave **1b**)  
**Prior debug context:** PR #15 (B1–B3 RAF, overflow, import buttons), PR #22 (B4–B13 trim, export UX, samples)

## Automated verification

| Check | Result |
|-------|--------|
| `npm run build` (clipcraft) | Pass |
| `cargo test --locked` (src-tauri, 7 tests) | Pass |
| CI on PR #25 (build-and-check + linux-tauri-smoke) | Green before merge |
| Vite dev server HTTP (`localhost:1420`) | 200 |

## Manual / UI verification (cloud VM)

Environment: `DISPLAY=:1`, `npm run tauri dev`, window title **RenderEdit Studio**.

| Journey | Result | Notes |
|---------|--------|-------|
| App launch + shell layout | Pass | Window opens; no crash; shell uses viewport-locked CSS (`100dvh`, panel `min-height: 0`) per #15 |
| Import modal (Ctrl+I, Ctrl+M) | Partial | Modals open via shortcuts; **native file picker** not reliably driven with xdotool in this VM (no separate chooser window in WM list) |
| Import video + audio, bin vs timeline | Not fully E2E | Logic reviewed in `App.tsx` / `runImport`; probes via `ffprobe` on fixtures OK |
| Trim / slice / reorder | Code + prior PRs | `clampClipTrim`, razor tool, `MOVE_CLIP`, `SPLIT_*` reducer paths consistent |
| Playback (play/pause/scrub) | Partial | Space / transport exercised via xdotool; RAF continuity fixes from #15 remain in `useEditor` + `ProgramMonitor` |
| Export (3 qualities + errors) | Partial | Rust `export_timeline` + balanced unit test pass; **High/Compact** share `quality_args` with documented CRF/scale; full UI save path not confirmed in VM |
| Import/export modals (B-1.0-18) | Pass | Dialog markup, focus trap, Esc, quality hints present (#24) |
| Shortcuts (S, Space, Ctrl+I/M) | Pass | Handlers in `App.tsx`; blocked when modals open (#22 B11) |
| Inspector Edit + stub tabs | Pass | Edit tab + disabled Effects/Transitions; stub sections render without crash |

**Artifact:** `/opt/cursor/artifacts/clipcraft-extensive-debug-ui-smoke.mp4` (launch, modals, transport smoke via xdotool)

## Findings (severity P0–P3)

| Area | Issue | Severity | Fixed? |
|------|--------|----------|--------|
| Merge / CI | — | — | N/A (PR #25 merged) |
| Blockers | None identified on mvp after merge | — | — |
| Import UX | Sample cards in empty bin are decorative only (no click-to-import) | P3 | Open |
| Branding | Top bar shows “Video Editor”; window/title is RenderEdit Studio | P3 | Open |
| Test coverage | No automated FE/E2E; cloud agent cannot fully script Tauri native dialogs | P2 | Open (process) |
| Export | Unit tests cover `Balanced` + concat fallback; High/Compact not separate tests | P3 | Open |
| V1.1+ stubs | Timeline tools (crop, ripple, text, link), Templates tab, inspector stubs | P3 | Expected / queued in BUILD_QUEUE |
| Platform | EGL DRI3 warnings on VM (software rendering) | P3 | Environmental |

## Recommendation

- **No fix branch required** for Train A gate: no P0/P1 regressions on `cursor/clipcraft-mvp-8a33` after #25.
- Coordinator: complete **1c** (optional V1.0 integration tag / ship note), then start **2a** (V1.1 source monitor) per `docs/BUILD_QUEUE.md` — do not skip **1c** unless coordinator explicitly waives it.

## Commands reference

```bash
cd clipcraft && npm run build
cd clipcraft/src-tauri && cargo test --locked
gh pr merge 25 --merge   # completed 2026-12-13 → a6bc601 on mvp
```