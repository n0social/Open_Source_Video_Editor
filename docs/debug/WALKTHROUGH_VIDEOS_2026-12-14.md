# Walkthrough videos — RenderEdit Studio MVP (2026-12-14)

Captured against **`cursor/clipcraft-mvp-8a33`** at **`52f068000e52bfa7c7f4c04efc6e19f3ebed0a7e`** (`npm run build` clean; desktop via existing `npm run tauri dev` in tmux, session `clipcraft-demo` / `clipcraft-tauri-dev`). Sample media: `/tmp/clipcraft_test_demo.mp4`, `/tmp/out1.mp4`, `/tmp/media/a.mp4` (ffmpeg `testsrc` + `sine` or prior fixtures). UI driven with `xdotool`; recordings via `RecordScreen`.

Artifacts directory: `/opt/cursor/artifacts/`

| Artifact | What it shows |
|----------|----------------|
| `clipcraft_mvp_progress_screenshot.png` | Full editor: media bin, Source/Program monitors, inspector (Edit/color/transform), timeline **V2/V1/A1/A2**, toolbar, status (ffmpeg label). Clip on V1/A1 after import. |
| `clipcraft_demo_shell_and_import.mp4` | Tauri shell layout, Project Media bin, **Ctrl+M** bin import + file picker, import modal preview. |
| `clipcraft_demo_timeline_edit.mp4` | Clip select, playhead scrub, **C** slice, **Ctrl+Z** undo, inspector trim out tweak + undo. |
| `clipcraft_demo_inspector_color_audio.mp4` | **V1** clip: Color exposure/contrast sliders; **A1** clip: audio gain + mute. |
| `clipcraft_demo_export.mp4` | **Export** modal: quality preset, normalize toggle, save-location flow (save dialog dismissed). |

## Bugs noted during capture

1. **Program/Source monitor decode** — Red banner: `Could not decode "<file>.mp4". The file may be corrupt or use an unsupported codec.` for valid H.264 assets probed OK by system `ffprobe` (`clipcraft_test_demo.mp4`, `out1.mp4`). Timeline/inspector/export UI still usable; program monitor often black; clip tile shows **?** badge.
2. **Lift-delete gap** — After deleting a clip, a labeled **GAP** region can remain on V1/A1 (expected lift mode, but visually noisy in demos).

## Related prior pass

See also `docs/debug/FEATURE_WALKTHROUGH_VIDEOS_2026-12-13.md` for the 2026-12-13 feature index and stub vs wired inspector notes (some Color UI is now interactive on the MVP branch).