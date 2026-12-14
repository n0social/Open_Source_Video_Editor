# Debug pass — 2026-12-14 (pre–V1.8 merge)

**Scope:** Train C/D integration on `cursor/clipcraft-mvp-8a33` (post PR #43 / V1.7) and PR #44 V1.8 audio levels.  
**Agent branch:** `cursor/debug-pass-8a33` (documentation only; no product fixes required).  
**Do not merge:** This pass does not merge #44 or start V1.9.

## Environment

| Item | Value |
|------|--------|
| VM | Cursor Cloud Agent, Linux |
| `DISPLAY` | `:1` (GUI available; Tauri dev not fully exercised) |
| Node | v22.24.0 |
| Rust | 1.94.1 |
| FFmpeg | 6.1.1 (system `/usr/bin/ffmpeg`) |
| Review SHAs | mvp `5140f51`, v18 `b9b4810` |

## Branches validated

| Branch | Role | SHA |
|--------|------|-----|
| `origin/cursor/clipcraft-mvp-8a33` | Integration (V1.4–V1.7 merged) | `5140f51` |
| `origin/cursor/v18-audio-levels-8a33` | PR #44 head (V1.8) | `b9b4810` |

## Commands run

### Integration (`5140f51`, worktree)

```bash
cd clipcraft && npm ci && npm run build
cd clipcraft/src-tauri && cargo check && cargo test --locked
```

### V1.8 (`b9b4810`, workspace)

```bash
cd clipcraft && npm run build
cd clipcraft/src-tauri && cargo check && cargo test --locked
npm run preview -- --host 127.0.0.1 --port 1420   # curl → HTTP 200
```

### PR #44 CI (GitHub Actions)

- Workflow run [49196204336](https://github.com/n0social/Open_Source_Video_Editor/actions/runs/49196204336) on `b9b4810`:
  - **build-and-check:** success
  - **linux-tauri-smoke:** success (bundled FFmpeg + `.deb` smoke)

## Automated results

| Check | mvp `5140f51` | v18 `b9b4810` | PR #44 CI |
|-------|---------------|---------------|-----------|
| `npm run build` | Pass | Pass | Pass |
| `cargo check` | Pass (via test prelude) | Pass | Pass |
| `cargo test --locked` | 12 passed | 12 passed | Pass |
| `linux-tauri-smoke` | (not re-run locally) | — | Pass |

**Runtime:** Full `npm run tauri dev` GUI journey not repeated in this pass (prior 2026-12-13 smoke). Production bundle HTTP via `vite preview` returned 200.

## Static review (V1.4–V1.8 focus areas)

### Gaps model (V1.5+)

- Lift delete replaces clips with `kind: "gap"` items; ripple delete filters the clip out; “close all gaps” removes gap items (`timelineDelete.ts`).
- V1 gap delete triggers `rippleCloseAllGaps` when a gap is selected — consistent with inspector UX.
- **Assessment:** No new logic holes spotted; A1 mirroring uses gap placeholders via `mirrorA1ToV1`.

### Ripple trim (V1.6)

- Head ripple adjusts leading gap via `applyRippleTrimIn`; tail “ripple” tool uses `applyRippleTrimOut` (single-clip trim only — tail shift is via sequential layout / V1 track model, not classic NLE tail ripple).
- Trim drags use `skipHistory` + `CAPTURE_UNDO_CHECKPOINT` pattern in `TimelineChrome` — undo stack should collapse drags to one step (unchanged from V1.4).
- **Assessment:** Matches documented B-1.6 scope; no regressions introduced in V1.8.

### A1 sync (V1.7 + V1.8)

- `syncA1` → `mirrorA1ToV1` copies trim and **audio gain/mute** from V1 linked clips to A1 rows.
- Detached / standalone A1 edits go through `UPDATE_A1_CLIP` (linked rows intentionally read-only for mix).
- Program monitor: default playback uses V1 video element audio; **Solo A1** mutes V1 and plays hidden `<audio>` from A1 (`ProgramMonitor.tsx`).
- `syncLinkedA1AudioMix` exists but is unused (mirror path covers linked mix) — dead code, not a functional bug.

### Export audio filters (V1.8)

- Per-segment `volume=0` / `volume={dB}dB` via `segment_audio_filter` in `ffmpeg.rs`; wired from `timelineClipToExportWire` / `ExportClip`.
- Optional post-pass `loudnorm=I=-16:TP=-1.0:LRA=11:linear=true` when `normalize_peak` is true.
- **Assessment:** Struct defaults and serde `#[serde(default)]` on `audio_gain_db` / `audio_muted` preserve round-trip; no Rust unit tests specifically assert audio filter strings (gap in coverage, not runtime failure in compile tests).

### Undo stack

- Snapshots include `clips`, `a1Clips`, `selectedClipId` — not `a1Solo` or transport prefs.
- `UPDATE_CLIP` (gain/mute) is undoable; `SET_A1_SOLO` is not in `UNDOABLE` set — solo toggles survive undo of other edits.

### `.oseproj` (data loss)

- V1.8 fields `audioGainDb`, `audioMuted` on V1 and A1 clips; `timeline.a1Solo` optional — parsed and serialized in `oseproj.ts`.
- Project replace resets undo history (`REPLACE_PROJECT`) — expected.
- **Assessment:** No schema omissions found for V1.8 audio fields.

## Issues found

Severity: **P0** blocker, **P1** major, **P2** moderate, **P3** minor.

| ID | Area | Issue | Severity | Fix in debug branch? |
|----|------|--------|----------|----------------------|
| D-14-01 | Export | Timeline export still uses **V1 clips only** (`exportTimeline(state.clips, …)`). Standalone A1-only edits are not mixed into export (pre-V1.8 limitation). | P2 | Deferred — post–V1.9 audio mix/export (not V1.9 scope) |
| D-14-02 | Export | **Normalize peak** runs `loudnorm` on the final file with no guard when the output has **no audio stream** (e.g. all-muted video-only sequence). FFmpeg may error at normalize phase. | P2 | No — suggest skip when probe has no audio |
| D-14-03 | Undo | `a1Solo` (and other monitor prefs) not in undo snapshots; undo after solo can leave surprising monitor state. | P3 | No |
| D-14-04 | Tests | No unit tests for `segment_audio_filter` / `normalize_export_audio_peak`. | P3 | No |
| D-14-05 | Code hygiene | `syncLinkedA1AudioMix` unused (mirror handles linked gain). | P3 | No |

**P0 / P1:** None. No build failures, export unit tests still pass, no `.oseproj` field drops identified for V1.8.

## Recommended fixes (for follow-up, not blocking #44)

1. **D-14-02:** Before `normalize_export_audio_peak`, ffprobe output; skip normalize (or show clear UI error) when `has_audio` is false.
2. **D-14-01:** Track export design for A1 / multi-track mix (V1.9 backlog).
3. **D-14-03:** Extend `UndoableEditorSnapshot` with `a1Solo` if product wants solo in undo stack.
4. **D-14-04:** Add Rust tests asserting audio filter fragments for mute / +6 dB / unity.

## Merge / V1.9 gate recommendation

| Question | Answer |
|----------|--------|
| Safe to merge **PR #44** into `cursor/clipcraft-mvp-8a33`? | **Yes**, after coordinator acknowledgment of P2 export limitations above. Local and CI **build-and-check** + **linux-tauri-smoke** green on `b9b4810`. |
| Safe to start **V1.9** work on mvp post-merge? | **Yes**, with D-14-01 (A1/export mix) and D-14-02 (normalize guard) good first tickets. |
| Debug fix branch / PR? | **Not required** — no critical breakages; `cursor/debug-pass-8a33` carries this report only. |

## References

- PR #44: https://github.com/n0social/Open_Source_Video_Editor/pull/44
- Prior debug: [EXTENSIVE_DEBUG_2026-12-13.md](EXTENSIVE_DEBUG_2026-12-13.md)