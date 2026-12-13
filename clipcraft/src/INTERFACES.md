# ClipCraft layout component props (Worker C)

Shell components under `src/components/layout/`. Wire editor state through these props; avoid reaching into child DOM.

## `EditorLayout`

| Prop | Type | Role |
|------|------|------|
| `topBar` | `ReactNode` | Full-width header slot |
| `mediaBin` | `ReactNode` | Left column, full height |
| `programMonitor` | `ReactNode` | Center top |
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

Future: `onAssetSelect`, `onAssetDragStart`, drag-to-timeline, `activeTab`.

## `ProgramMonitor`

| Prop | Type | Role |
|------|------|------|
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
| `onSlice?` | `() => void` | Split at playhead (shortcut S) |
| `canSlice?` | `boolean` | Enable split-at-playhead |
| `onSliceAtTime?` | `(time: number) => void` | Razor: split at timeline time on clip click |
| `canSliceAtTime?` | `(time: number) => boolean` | Validate razor click split |

Future: zoom %, snapping, multi-track placement, drag-from-bin.

## `InspectorPanel`

| Prop | Type | Role |
|------|------|------|
| `clip` | `TimelineClip \| null` | Selected clip |
| `onChange` | `(patch: Partial<TimelineClip>) => void` | Trim updates |
| `onDelete` | `() => void` | Remove clip |
| `onMove` | `(dir: -1 \| 1) => void` | Reorder |
| `onSplit` | `() => void` | Split at playhead |
| `canSplit` | `boolean` | Enable split |

Transform/color/video blocks are **visual stubs** until effects pipeline exists.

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