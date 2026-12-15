import type {
  A1TrackItem,
  SequenceExportRange,
  SequenceMarker,
  TimelineTrackItem,
  TimelineTransition,
} from "../types";

export const MAX_UNDO_DEPTH = 50;

export type UndoableEditorSnapshot = {
  clips: TimelineTrackItem[];
  v2Clips: TimelineTrackItem[];
  a1Clips: A1TrackItem[];
  transitions: TimelineTransition[];
  markers: SequenceMarker[];
  exportRange: SequenceExportRange;
  selectedClipId: string | null;
  selectedTransitionId: string | null;
  selectedMarkerId: string | null;
};

export function snapshotEditorState(
  clips: TimelineTrackItem[],
  v2Clips: TimelineTrackItem[],
  a1Clips: A1TrackItem[],
  transitions: TimelineTransition[],
  markers: SequenceMarker[],
  exportRange: SequenceExportRange,
  selectedClipId: string | null,
  selectedTransitionId: string | null,
  selectedMarkerId: string | null,
): UndoableEditorSnapshot {
  return {
    clips: clips.map((c) => ({ ...c })),
    v2Clips: v2Clips.map((c) => ({ ...c })),
    a1Clips: a1Clips.map((c) => ({ ...c })),
    transitions: transitions.map((t) => ({ ...t })),
    markers: markers.map((m) => ({ ...m })),
    exportRange: { ...exportRange },
    selectedClipId,
    selectedTransitionId,
    selectedMarkerId,
  };
}

export type CommandHistory = {
  past: UndoableEditorSnapshot[];
  future: UndoableEditorSnapshot[];
};

export function createCommandHistory(): CommandHistory {
  return { past: [], future: [] };
}

export function pushUndoSnapshot(history: CommandHistory, before: UndoableEditorSnapshot): CommandHistory {
  const past = [...history.past, before];
  if (past.length > MAX_UNDO_DEPTH) past.shift();
  return { past, future: [] };
}

export function undoHistory(
  history: CommandHistory,
  current: UndoableEditorSnapshot,
): { history: CommandHistory; snapshot: UndoableEditorSnapshot | null } {
  if (history.past.length === 0) return { history, snapshot: null };
  const past = [...history.past];
  const previous = past.pop()!;
  return {
    history: { past, future: [current, ...history.future] },
    snapshot: previous,
  };
}

export function redoHistory(
  history: CommandHistory,
  current: UndoableEditorSnapshot,
): { history: CommandHistory; snapshot: UndoableEditorSnapshot | null } {
  if (history.future.length === 0) return { history, snapshot: null };
  const future = [...history.future];
  const next = future.shift()!;
  return {
    history: { past: [...history.past, current], future },
    snapshot: next,
  };
}

export type EditorActionType =
  | "ADD_CLIP"
  | "UPDATE_CLIP"
  | "DELETE_CLIP"
  | "CLOSE_ALL_GAPS"
  | "MOVE_CLIP"
  | "SPLIT_AT_PLAYHEAD"
  | "SPLIT_AT_TIME"
  | "INSERT_SOURCE_AT_PLAYHEAD"
  | "OVERWRITE_SOURCE_AT_PLAYHEAD"
  | "RIPPLE_OVERWRITE_SOURCE_AT_PLAYHEAD"
  | "REPLACE_SOURCE_IN_SELECTED_CLIP"
  | "PLACE_ASSET_ON_TIMELINE"
  | "PLACE_ASSET_ON_A1"
  | "PLACE_ASSET_ON_V2"
  | "PLACE_SOURCE_ON_V2_AT_PLAYHEAD"
  | "ADD_TEXT_ON_V2_AT_PLAYHEAD"
  | "ADD_TEXT_ON_V2_AT_TIME"
  | "UPDATE_TEXT_CLIP"
  | "DETACH_AUDIO"
  | "UPDATE_A1_CLIP"
  | "ROLLING_EDIT"
  | "EXTEND_CLIP_TO_PLAYHEAD"
  | "SLIP_EDIT"
  | "SLIDE_EDIT"
  | "ADD_CROSS_DISSOLVE"
  | "ADD_TRANSITION"
  | "SET_TRANSITION_TYPE"
  | "UPDATE_TRANSITION"
  | "REMOVE_TRANSITION"
  | "ADD_MARKER"
  | "UPDATE_MARKER"
  | "DELETE_MARKER"
  | "SET_EXPORT_IN"
  | "SET_EXPORT_OUT"
  | "CLEAR_EXPORT_RANGE";

const UNDOABLE: ReadonlySet<EditorActionType> = new Set([
  "ADD_CLIP",
  "UPDATE_CLIP",
  "DELETE_CLIP",
  "CLOSE_ALL_GAPS",
  "MOVE_CLIP",
  "SPLIT_AT_PLAYHEAD",
  "SPLIT_AT_TIME",
  "INSERT_SOURCE_AT_PLAYHEAD",
  "OVERWRITE_SOURCE_AT_PLAYHEAD",
  "RIPPLE_OVERWRITE_SOURCE_AT_PLAYHEAD",
  "REPLACE_SOURCE_IN_SELECTED_CLIP",
  "PLACE_ASSET_ON_TIMELINE",
  "PLACE_ASSET_ON_A1",
  "PLACE_ASSET_ON_V2",
  "PLACE_SOURCE_ON_V2_AT_PLAYHEAD",
  "ADD_TEXT_ON_V2_AT_PLAYHEAD",
  "ADD_TEXT_ON_V2_AT_TIME",
  "UPDATE_TEXT_CLIP",
  "DETACH_AUDIO",
  "UPDATE_A1_CLIP",
  "ROLLING_EDIT",
  "EXTEND_CLIP_TO_PLAYHEAD",
  "SLIP_EDIT",
  "SLIDE_EDIT",
  "ADD_CROSS_DISSOLVE",
  "ADD_TRANSITION",
  "SET_TRANSITION_TYPE",
  "UPDATE_TRANSITION",
  "REMOVE_TRANSITION",
  "ADD_MARKER",
  "UPDATE_MARKER",
  "DELETE_MARKER",
  "SET_EXPORT_IN",
  "SET_EXPORT_OUT",
  "CLEAR_EXPORT_RANGE",
]);

export function isUndoableEditorAction(type: string): type is EditorActionType {
  return UNDOABLE.has(type as EditorActionType);
}