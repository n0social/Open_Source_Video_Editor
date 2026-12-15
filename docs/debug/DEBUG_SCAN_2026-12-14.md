# Debug scan — 2026-12-14

**Base:** `cursor/wave3-integration-8a33` @ `eaa8f40`  
**Fix branch:** `cursor/debug-scan-fix-8a33`

## Commands & results

| Check | Result |
|-------|--------|
| `cd clipcraft && npm run build` (includes `tsc`) | **PASS** |
| `cd clipcraft/src-tauri && cargo check --locked` | **PASS** |
| `cd clipcraft/src-tauri && cargo test --locked` | **PASS** (19 unit tests) |
| `cargo clippy -- -D warnings` | **FAIL** (3 lints; not run in CI — informational only) |
| GitHub Actions on integration tip | **PASS** (`build-and-check`, `linux-tauri-smoke`) |

### Optional clippy (not CI-gated)

- `manual_div_ceil` — `ffmpeg.rs:683`
- `format_in_format_args` — `ffmpeg.rs:1501`
- `too_many_arguments` — `export_timeline` — `ffmpeg.rs:1541`

## Code issue found (runtime)

`useStereoPeakMeter` created a new `AudioContext` per hook instance and called `createMediaElementSource` on the same media element twice → `InvalidAccessError`, blank React tree when opening projects with multiple meters.

**Fix:** cherry-picked from `cursor/fix-shared-audio-context-8a33` (`b8ddd6e`) — shared metering `AudioContext`, guard `connect` failures, do not close shared context on unmount.

## Fixes in this branch

- `clipcraft/src/hooks/useStereoPeakMeter.ts` — shared AudioContext (see above)