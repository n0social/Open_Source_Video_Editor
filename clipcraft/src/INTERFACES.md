# ClipCraft layout component props (Worker C)

Shell components under `src/components/layout/`. Wire editor state through these props; avoid reaching into child DOM.

## `EditorLayout`

| Prop | Type | Role |
|------|------|------|
| `topBar` | `ReactNode` | Full-width header slot |
| `mediaBin` | `ReactNode` | Left column, full height |
| `sourceMonitor` | `ReactNode` | Center top-left (B-1.1-01) |
| `programMonitor` | `ReactNode` | Center top-right |
| `timeline` | `ReactNode` | Center bottom |
| `inspector` | `ReactNode` | Right column, full height |
| `statusBar` | `ReactNode` | Footer status line |
| `notices?` | `ReactNode` | Banners below header |

## `TopBar`

| Prop | Type | Role |
|------|------|------|
| `projectTitle?` | `string` | Center project name |
| `projectVersion?` | `string` | Version chip |
| `onExport?` | `() => void` | Export action (no transport here) |
| `exporting?` | `boolean` | Disable export button |
| `onSettings?` | `() => void` | Settings stub |
| `onHelp?` | `() => void` | Help stub |

## `MediaBinPanel`

| Prop | Type | Role |
|------|------|------|
| `assets?` | `MediaAsset[]` | Bin items; empty → placeholder grid |
| `searchQuery?` | `string` | Controlled search |
| `onSearchChange?` | `(q: string) => void` | Search handler |
| `onImport?` | `() => void` | Import and append timeline clips (`+`) |
| `onImportToBinOnly?` | `() => void` | Bin-only import (`⊕`, no auto clip) |

| `selectedAssetId?` | `string \| null` | Highlight bin item loaded in source monitor |
| `onSelectAsset?` | `(assetId: string) => void` | Single click → load source (clears timeline selection) |
| `onOpenSourceAsset?` | `(assetId: string) => void` | Double-click / Enter → load source |

**Templates tab:** switchable stub with decorative “Preview only” cards (no import). **Project Media** remains the only functional tab for bin I/O.

Future: `onAssetDragStart`, drag-to-timeline, template import.

## `SourceMonitor`

| Prop | Type | Role |
|------|------|------|
| `asset` | `MediaAsset \| null` | Bin clip shown in source viewer |
| `playhead` | `number` | Source time (seconds) |
| `duration` | `number` | Full source length |
| `isPlaying` | `boolean` | Source transport state |
| `marks` | `SourceIoMarks` | In/out stub display |
| `isActive` | `boolean` | Focus ring — routes `Space` / `I` / `O` |
| `onActivate?` | `() => void` | Pointer focus → source |
| `onTogglePlay?`, `onScrub?` | callbacks | Source-only transport |

## `ProgramMonitor`

| Prop | Type | Role |
|------|------|------|
| `isActive?` | `boolean` | Focus ring — program shortcuts |
| `onActivate?` | `() => void` | Pointer focus → program |
| `context` | `{ clip, sourceTime, timelineOffset } \| null` | Active clip at playhead |
| `onProgramAdvance?` | `(t: number) => void` | Sync playhead during playback (multi-clip) |
| `onClipTrimEnd?` | `() => void` | Advance to next clip at trim-out |
| `isPlaying` | `boolean` | Playback state |
| `playhead` | `number` | Timeline seconds |
| `duration` | `number` | Sequence duration |
| `onTogglePlay` | `() => void` | Play/pause |
| `onScrub?` | `(t: number) => void` | Transport range scrubber |
| `transport?` | `Partial<Omit<TransportBarProps, "onScrub">>` | Skip/rewind/ff handlers |

## `TransportBar`

| Prop | Type | Role |
|------|------|------|
| `playhead`, `duration`, `isPlaying` | numbers/bool | Display |
| `disabled?` | `boolean` | Gray out controls |
| `onTogglePlay`, `onSkipBack`, `onSkipForward`, `onRewind`, `onFastForward` | optional callbacks | Transport actions |
| `onScrub?` | `(t: number) => void` | Range scrubber when provided |

## `TimelineChrome`

| Prop | Type | Role |
|------|------|------|
| `clips` | `TimelineClip[]` | Clips on V1 (only active lane wired) |
| `selectedId` | `string \| null` | Selection |
| `playhead` | `number` | Playhead position (seconds) |
| `duration` | `number` | Total length |
| `onSelect` | `(id: string) => void` | Clip click |
| `onScrub` | `(t: number) => void` | Click empty lane to scrub |
| `onSlice?` | `() => void` | Split at playhead (shortcut `C`) |
| `canSlice?` | `boolean` | Enable split-at-playhead |
| `onSliceAtTime?` | `(time: number) => void` | Razor: split at timeline time on clip click |
| `canSliceAtTime?` | `(time: number) => boolean` | Validate razor click split |
| `zoomPercent`, `onZoomChange` | number, callback | Horizontal timeline zoom (B-1.4-01) |
| `snapEnabled`, `onSnapChange` | boolean, callback | Snap toggle (shortcut `S`) |
| `activeTool`, `onActiveToolChange` | `select \| razor \| hand \| ripple` | Timeline tools |
| `onBeginTrimGesture?`, `onTrimClip?` | callbacks | Drag trim handles (single undo per gesture) |
| `clipThumbnails?` | map assetId → URL | First-frame thumbs when Tauri/ffmpeg available |

Future: multi-track placement polish.

## `MediaBinPanel` (selection)

| Prop | Type | Role |
|------|------|------|
| `selectedAssetId?` | `string \| null` | Bin item highlighted for preview |
| `onSelectAsset?` | `(assetId: string) => void` | Click imported item → program monitor bin preview (no timeline edit) |

## `InspectorPanel`

| Prop | Type | Role |
|------|------|------|
| `clip` | `TimelineClip \| null` | Selected timeline clip |
| `previewAsset?` | `MediaAsset \| null` | Source-only hint when edit gate blocks trim |
| `canEditClip?` | `boolean` | Program focus + timeline selection (`editGate`) |
| `onChange` | `(patch: Partial<TimelineClip>) => void` | Trim updates |
| `onDelete` | `() => void` | Remove clip (lift or ripple per default) |
| `onMove` | `(dir: -1 \| 1) => void` | Reorder |
| `onSplit` | `() => void` | Split at playhead |
| `canSplit` | `boolean` | Enable split |

**Edit tab:** trim + color sliders are live when `canEditClip`. Transform, Video (opacity/blend), and Look (LUT) are read-only stubs tied to [`clip-schema.ts`](./clip-schema.ts) neutrals — see [`docs/UI_STUBS.md`](../../docs/UI_STUBS.md).

**Effects / Transitions tabs:** clickable; empty states reference V1.14+ stacks and respect the same edit gate as trim.

## `StatusBar`

| Prop | Type | Role |
|------|------|------|
| `playhead?` | `number` | Timecode display |
| `ffmpegLabel?` | `string` | FFmpeg availability string |
| `exportStatus?` | `string \| null` | In-progress export message |
| `banner?` | `string \| null` | Optional inline notice |

## Legacy panels (still available)

- `components/Preview.tsx` — superseded by `ProgramMonitor`
- `components/Timeline.tsx` — superseded by `TimelineChrome`
- `components/Inspector.tsx` — embedded in `InspectorPanel` Edit tab
- `components/Toolbar.tsx` — superseded by `TopBar` + `StatusBar`

Types: `src/types.ts` (`MediaAsset`, `TimelineClip`, `ExportQuality`).