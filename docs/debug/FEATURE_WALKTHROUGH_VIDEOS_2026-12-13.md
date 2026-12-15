# Feature walkthrough debug videos (2026-12-13)

Per-feature screen recordings of the RenderEdit Studio MVP shell and wired editor flows. Captured with `npm run tauri dev` running in tmux (`clipcraft-tauri-dev`) against `cursor/clipcraft-mvp-8a33`, sample media generated at `clipcraft/public/sample-walkthrough.mp4` (`ffmpeg` testsrc + sine), and the desktop UI driven while recording via `RecordScreen`.

Artifacts are stored on the agent VM at:

`/opt/cursor/artifacts/`

## Feature index

| Feature segment | Video path |
|-----------------|------------|
| Shell layout (top bar, media bin, program monitor, timeline, inspector, status) | `/opt/cursor/artifacts/clipcraft_shell_layout.mp4` |
| Import modals (timeline vs bin) and timeline after import | `/opt/cursor/artifacts/clipcraft_import_modals_and_timeline.mp4` |
| Trim, razor split, move earlier/later (reorder) | `/opt/cursor/artifacts/clipcraft_trim_slice_reorder.mp4` |
| Playback toggle and timeline scrub | `/opt/cursor/artifacts/clipcraft_playback_scrub.mp4` |
| Inspector with vs without a selected clip (includes Color section visibility) | `/opt/cursor/artifacts/clipcraft_inspector_with_and_without_clip.mp4` |
| Export modal (quality + choose location) | `/opt/cursor/artifacts/clipcraft_export_modal.mp4` |
| Disabled / stub tabs and settings banner | `/opt/cursor/artifacts/clipcraft_stub_tabs.mp4` |
| Keyboard shortcuts (`Ctrl+I`, `Ctrl+M`, `S`, Space) | `/opt/cursor/artifacts/clipcraft_shortcuts.mp4` |

## Color grading visibility (clip on timeline vs not implemented)

**When no clip is selected** on the timeline, the inspector’s Edit tab shows only the functional `Clip` panel empty state (“Select a clip on the timeline to trim or reorder it.”). The Transform / **Color** / Video chrome blocks are **not rendered** at all (`InspectorStubSections` is gated on `clip && …` in `clipcraft/src/components/layout/InspectorPanel.tsx`).

**When a clip is selected**, the Edit tab shows:

1. Stub sections above the working trim/reorder controls: Transform, **Color** (Color Grade, Brightness, Contrast, Saturation), and Video (Blend Mode, Opacity).
2. All of those controls are **disabled placeholders** (`stub-control`, `title="Coming soon"` on Effects/Transitions tabs). They do not read or write `TimelineClip` state and are not applied in preview or export (see `clipcraft/src/INTERFACES.md`: “Transform/color/video blocks are **visual stubs** until effects pipeline exists”).

**Summary:** Color grading UI is **visible only with a clip selected**; it is **not implemented** functionally—presentation-only stubs until a real effects/color pipeline ships.

## Related code

- Inspector gating and Color stub: `clipcraft/src/components/layout/InspectorPanel.tsx` (`InspectorStubSections`, Color heading ~lines 100–106).
- Working clip inspector (trim / move / split): `clipcraft/src/components/Inspector.tsx`.