import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import {
  createCommandHistory,
  isUndoableEditorAction,
  pushUndoSnapshot,
  redoHistory,
  snapshotEditorState,
  undoHistory,
  type CommandHistory,
} from "../lib/commandStack";
import {
  canEditClip as computeCanEditClip,
  canEditTimelineSelection,
  canEditTransitions as computeCanEditTransitions,
} from "../lib/editGate";
import {
  adjacentClipPairAt,
  clampTransitionFrames,
  DEFAULT_CROSS_DISSOLVE_FRAMES,
  findTransitionBetween,
  pruneTransitionsToTimeline,
  stripTransitionsForClip,
} from "../lib/transitions";
import type { TransitionType } from "../lib/transitionCatalog";
import { liftDeleteAt, rippleCloseAllGaps, rippleDeleteAt } from "../lib/timelineDelete";
import { isTextClip, isTimelineClip, isTimelineGap, trackItemDuration } from "../lib/timelineTrack";
import { newTextClip } from "../lib/titleClip";
import {
  insertClipAtPlayhead,
  overwriteClipAtPlayhead,
  replaceClipWithSource,
  rippleOverwriteAtPlayhead,
  timelineClipFromAsset,
} from "../lib/sourceTimelineEdit";
import { SHUTTLE_SPEED_STEPS } from "../lib/shortcuts";
import { timelineDurationForClip } from "../lib/clipSpeed";
import { clipAtTimelineTime, clipDuration, totalTimelineDuration } from "../lib/time";
import {
  clipAtV2TimelineTime,
  findClipTrack,
  programStackAtTime,
  timelineMaxDuration,
} from "../lib/v2Track";
import {
  transitionPreviewAtTime,
  type TransitionPreviewBlend,
} from "../lib/transitionPreview";
import {
  a1ClipFromAsset,
  isA1Clip,
  mirrorA1ToV1,
  totalA1Duration,
  withDefaultAudioLink,
  detachAudioForClip,
} from "../lib/a1Track";
import { applyRippleTrimIn, applyRippleTrimOut } from "../lib/rippleTrim";
import { extendClipToPlayhead } from "../lib/extendEdit";
import { slipClip } from "../lib/slipEdit";
import { applySlideEdit, findSlideNeighbors } from "../lib/slideEdit";
import { clampAudioTrimPatch, effectiveAudioTrim, hasSplitAvTrim } from "../lib/splitAvTrim";
import { sourceTrimFromMarks } from "../lib/sourceTimelineEdit";
import { clampClipTrim } from "../lib/trim";
import { defaultMarkerName, markersSorted } from "../lib/sequenceMarkers";
import {
  DEFAULT_VIDEO_TRACK_FLAGS,
  EMPTY_EXPORT_RANGE,
  type ActiveMonitor,
  type A1TimelineClip,
  type A1TrackItem,
  type DeleteMode,
  type MarkerColorId,
  type MediaAsset,
  type SequenceExportRange,
  type SequenceMarker,
  type SourceIoMarks,
  type TimelineClip,
  type TimelineTrackItem,
  type TimelineTransition,
  type VideoTrackFlags,
  type VideoTrackId,
} from "../types";

export type TimelineTool =
  | "select"
  | "razor"
  | "hand"
  | "ripple"
  | "rolling"
  | "slip"
  | "slide"
  | "text";

type ShuttleTap = { direction: -1 | 1; stepIndex: number };

export type { ActiveMonitor };

type State = {
  assets: MediaAsset[];
  clips: TimelineTrackItem[];
  v2Clips: TimelineTrackItem[];
  videoTrackFlags: VideoTrackFlags;
  a1Clips: A1TrackItem[];
  transitions: TimelineTransition[];
  a1TrackExpanded: boolean;
  a1Solo: boolean;
  selectedClipId: string | null;
  selectedTransitionId: string | null;
  sourceAssetId: string | null;
  activeMonitor: ActiveMonitor;
  playhead: number;
  sourcePlayhead: number;
  isPlaying: boolean;
  sourceIsPlaying: boolean;
  /** Signed playback rate when program is playing (shuttle / space). */
  programPlaybackRate: number;
  sourcePlaybackRate: number;
  sourceMarks: SourceIoMarks;
  timelineZoomPercent: number;
  snapEnabled: boolean;
  timelineTool: TimelineTool;
  sequenceFps: number;
  markers: SequenceMarker[];
  exportRange: SequenceExportRange;
  selectedMarkerId: string | null;
};

function mainTimelineDuration(state: State): number {
  return Math.max(
    timelineMaxDuration(
      state.clips,
      state.v2Clips,
      state.transitions,
      state.sequenceFps,
    ),
    totalA1Duration(state.a1Clips),
  );
}

type Action =
  | { type: "ADD_ASSET"; asset: MediaAsset }
  | { type: "UPDATE_ASSET"; asset: MediaAsset }
  | { type: "ADD_CLIP"; clip: TimelineClip }
  | { type: "SELECT_CLIP"; id: string | null }
  | { type: "SELECT_TRANSITION"; id: string | null }
  | { type: "ADD_CROSS_DISSOLVE"; leadingClipId: string }
  | { type: "ADD_TRANSITION"; leadingClipId: string; transitionType: TransitionType }
  | { type: "SET_TRANSITION_TYPE"; id: string; transitionType: TransitionType }
  | { type: "UPDATE_TRANSITION"; id: string; durationFrames: number; skipHistory?: boolean }
  | { type: "REMOVE_TRANSITION"; id: string }
  | { type: "SET_PLAYHEAD"; time: number }
  | { type: "SET_PLAYING"; playing: boolean; rate?: number }
  | {
      type: "UPDATE_CLIP";
      id: string;
      patch: Partial<TimelineClip>;
      skipHistory?: boolean;
      rippleTrim?: boolean;
    }
  | { type: "CAPTURE_UNDO_CHECKPOINT" }
  | { type: "DELETE_CLIP"; id: string; mode: DeleteMode }
  | { type: "CLOSE_ALL_GAPS" }
  | { type: "MOVE_CLIP"; id: string; direction: -1 | 1 }
  | { type: "SPLIT_AT_PLAYHEAD" }
  | { type: "SPLIT_AT_TIME"; time: number }
  | { type: "SET_ACTIVE_MONITOR"; monitor: ActiveMonitor }
  | { type: "LOAD_SOURCE_ASSET"; assetId: string }
  | { type: "SET_SOURCE_PLAYHEAD"; time: number }
  | { type: "SET_SOURCE_PLAYING"; playing: boolean; rate?: number }
  | { type: "SET_SOURCE_MARK_IN" }
  | { type: "SET_SOURCE_MARK_OUT" }
  | { type: "INSERT_SOURCE_AT_PLAYHEAD" }
  | { type: "OVERWRITE_SOURCE_AT_PLAYHEAD" }
  | { type: "RIPPLE_OVERWRITE_SOURCE_AT_PLAYHEAD" }
  | { type: "PLACE_SOURCE_ON_V2_AT_PLAYHEAD" }
  | { type: "REPLACE_SOURCE_IN_SELECTED_CLIP"; clipId?: string }
  | { type: "PLACE_ASSET_ON_TIMELINE"; assetId: string; mode: "append" | "at_playhead" }
  | { type: "PLACE_ASSET_ON_A1"; assetId: string; mode: "append" | "at_playhead" }
  | { type: "PLACE_ASSET_ON_V2"; assetId: string; mode: "at_playhead" }
  | { type: "ADD_TEXT_ON_V2_AT_PLAYHEAD"; durationSecs?: number }
  | { type: "ADD_TEXT_ON_V2_AT_TIME"; time: number; durationSecs?: number }
  | { type: "UPDATE_TEXT_CLIP"; id: string; patch: Partial<import("../types").TitleClipStyle> & { trimOut?: number } }
  | { type: "SET_VIDEO_TRACK_FLAG"; track: VideoTrackId; flag: "hidden" | "locked"; value: boolean }
  | { type: "DETACH_AUDIO"; videoClipId: string }
  | {
      type: "REPLACE_PROJECT";
      assets: MediaAsset[];
      clips: TimelineTrackItem[];
      v2Clips?: TimelineTrackItem[];
      videoTrackFlags?: VideoTrackFlags;
      a1Clips?: A1TrackItem[];
      a1Solo?: boolean;
      transitions?: TimelineTransition[];
      sequenceFps?: number;
      markers?: SequenceMarker[];
      exportRange?: SequenceExportRange;
    }
  | { type: "ADD_MARKER"; time?: number; color?: MarkerColorId }
  | { type: "UPDATE_MARKER"; id: string; patch: Partial<Pick<SequenceMarker, "name" | "color" | "time">> }
  | { type: "DELETE_MARKER"; id: string }
  | { type: "SELECT_MARKER"; id: string | null }
  | { type: "GO_TO_MARKER"; id: string }
  | { type: "GO_TO_NEXT_MARKER" }
  | { type: "GO_TO_PREV_MARKER" }
  | { type: "SET_EXPORT_IN"; time?: number }
  | { type: "SET_EXPORT_OUT"; time?: number }
  | { type: "CLEAR_EXPORT_RANGE" }
  | { type: "SET_A1_TRACK_EXPANDED"; expanded: boolean }
  | { type: "SET_A1_SOLO"; solo: boolean }
  | { type: "UPDATE_A1_CLIP"; id: string; patch: Partial<A1TimelineClip> }
  | { type: "SET_TIMELINE_ZOOM"; percent: number }
  | { type: "SET_SNAP_ENABLED"; enabled: boolean }
  | { type: "TOGGLE_SNAP" }
  | { type: "SET_TIMELINE_TOOL"; tool: TimelineTool }
  | { type: "SET_SEQUENCE_FPS"; fps: number }
  | {
      type: "ROLLING_EDIT";
      leftId: string;
      rightId: string;
      leftTrimOut: number;
      rightTrimIn: number;
      skipHistory?: boolean;
    }
  | { type: "EXTEND_CLIP_TO_PLAYHEAD"; clipId?: string }
  | {
      type: "SLIP_EDIT";
      clipId: string;
      delta: number;
      initialTrimIn: number;
      initialTrimOut: number;
      initialAudioTrimIn?: number;
      initialAudioTrimOut?: number;
      skipHistory?: boolean;
    }
  | {
      type: "SLIDE_EDIT";
      clipId: string;
      prevId: string;
      nextId: string;
      delta: number;
      initialPrevTrimOut: number;
      initialNextTrimIn: number;
      skipHistory?: boolean;
    }
  | {
      type: "RESTORE_UNDO_SNAPSHOT";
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

function newId(): string {
  return crypto.randomUUID();
}

function sourceDurationFor(state: State): number {
  if (!state.sourceAssetId) return 0;
  return state.assets.find((a) => a.id === state.sourceAssetId)?.duration ?? 0;
}

function focusProgram(state: State, patch: Partial<State> = {}): State {
  return { ...state, ...patch, activeMonitor: "program", sourceIsPlaying: false };
}

function focusSource(state: State, assetId: string): State {
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset) return state;
  return {
    ...state,
    sourceAssetId: asset.id,
    sourcePlayhead: 0,
    sourceIsPlaying: false,
    sourceMarks: { markIn: null, markOut: null },
    selectedClipId: null,
    selectedTransitionId: null,
    activeMonitor: "source",
    isPlaying: false,
  };
}


function marksForAssetPlacement(state: State, assetId: string): SourceIoMarks {
  if (state.sourceAssetId === assetId) return state.sourceMarks;
  return { markIn: null, markOut: null };
}

function sourceVideoAsset(state: State): MediaAsset | undefined {
  const id = state.sourceAssetId;
  if (!id) return undefined;
  const asset = state.assets.find((a) => a.id === id);
  return asset?.hasVideo ? asset : undefined;
}

function timelineClipFromSourceState(state: State): TimelineClip | null {
  const asset = sourceVideoAsset(state);
  if (!asset) return null;
  const raw = timelineClipFromAsset(asset, state.sourceMarks, newId());
  const clip = withDefaultAudioLink(raw, asset);
  return clipDuration(clip) > 0 ? clip : null;
}

function placeClipOnTimeline(
  state: State,
  asset: MediaAsset,
  marks: SourceIoMarks,
  mode: "insert" | "overwrite" | "append" | "at_playhead",
): State {
  if (state.videoTrackFlags.v1Locked) return state;
  if (!asset.hasVideo && asset.hasAudio) {
    return placeAudioOnA1(state, asset, marks, mode === "append" ? "append" : "at_playhead");
  }
  const raw = timelineClipFromAsset(asset, marks, newId());
  const clip = withDefaultAudioLink(raw, asset);
  if (clipDuration(clip) <= 0) return state;
  if (mode === "append") {
    const nextClips = [...state.clips, clip];
    const a1Clips = mirrorA1ToV1(nextClips, state.a1Clips, state.assets, newId);
    return focusProgram({
      ...state,
      clips: nextClips,
      a1Clips,
      selectedClipId: clip.id,
      playhead: totalTimelineDuration(state.clips, state.transitions, state.sequenceFps),
    });
  }
  const at = state.playhead;
  const nextClips =
    mode === "overwrite"
      ? overwriteClipAtPlayhead(state.clips, at, clip, newId)
      : insertClipAtPlayhead(state.clips, at, clip, newId);
  const a1Clips = mirrorA1ToV1(nextClips, state.a1Clips, state.assets, newId);
  return focusProgram({ ...state, clips: nextClips, a1Clips, selectedClipId: clip.id, playhead: at });
}

function placeAudioOnA1(
  state: State,
  asset: MediaAsset,
  marks: SourceIoMarks,
  mode: "append" | "at_playhead",
): State {
  const { trimIn, trimOut } = sourceTrimFromMarks(marks, asset.duration);
  const clip = a1ClipFromAsset(asset, { trimIn, trimOut }, newId());
  if (clipDuration(clip) <= 0) return state;
  const nextA1 =
    mode === "append"
      ? [...state.a1Clips, clip]
      : (insertClipAtPlayhead(state.a1Clips, state.playhead, clip, newId) as A1TrackItem[]);
  return focusProgram({
    ...state,
    a1Clips: nextA1,
    selectedClipId: clip.id,
    playhead: mode === "append" ? totalA1Duration(state.a1Clips) : state.playhead,
  });
}

function syncA1(state: State, nextClips: TimelineTrackItem[]): A1TrackItem[] {
  return mirrorA1ToV1(nextClips, state.a1Clips, state.assets, newId);
}

function addTextOnV2AtTime(state: State, time: number, durationSecs: number): State {
  if (state.videoTrackFlags.v2Locked) return state;
  const clip = newTextClip(durationSecs, newId());
  const at = Math.max(0, time);
  const v2Clips = insertClipAtPlayhead(state.v2Clips, at, clip, newId);
  return focusProgram({ ...state, v2Clips, selectedClipId: clip.id, playhead: at });
}

function placeClipOnV2(
  state: State,
  asset: MediaAsset,
  marks: SourceIoMarks,
): State {
  if (!asset.hasVideo || state.videoTrackFlags.v2Locked) return state;
  const raw = timelineClipFromAsset(asset, marks, newId());
  const clip: TimelineClip = { ...raw, audioLink: "off" };
  if (clipDuration(clip) <= 0) return state;
  const at = state.playhead;
  const v2Clips = insertClipAtPlayhead(state.v2Clips, at, clip, newId);
  return focusProgram({ ...state, v2Clips, selectedClipId: clip.id, playhead: at });
}

function splitAtTimelineTime(state: State, time: number): State {
  if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
  const onV2 =
    state.selectedClipId && findClipTrack(state.selectedClipId, state.clips, state.v2Clips) === "v2";
  if (onV2) {
    if (state.videoTrackFlags.v2Locked) return state;
    const hit = clipAtV2TimelineTime(state.v2Clips, time);
    if (
      !hit ||
      hit.localTime <= 0.05 ||
      hit.localTime >= timelineDurationForClip(hit.clip) - 0.05
    ) {
      return state;
    }
    const splitPoint = hit.clip.trimIn + hit.localTime;
    let first: TimelineTrackItem;
    let second: TimelineTrackItem;
    if (isTextClip(hit.clip)) {
      first = { ...hit.clip, id: newId(), trimOut: splitPoint };
      second = { ...hit.clip, id: newId(), trimIn: splitPoint };
    } else {
      first = { ...hit.clip, id: newId(), trimOut: splitPoint };
      second = { ...hit.clip, id: newId(), trimIn: splitPoint };
    }
    const v2Clips = state.v2Clips.flatMap((c) =>
      c.id === hit.clip.id ? [first, second] : [c],
    );
    return focusProgram({
      ...state,
      v2Clips,
      selectedClipId: second.id,
      playhead: time,
    });
  }
  const hit = clipAtTimelineTime(state.clips, time, state.transitions, state.sequenceFps);
  if (
    !hit ||
    hit.localTime <= 0.05 ||
    hit.localTime >= timelineDurationForClip(hit.clip) - 0.05
  ) {
    return state;
  }
  const splitPoint = hit.clip.trimIn + hit.localTime;
  const first: TimelineClip = { ...hit.clip, id: newId(), trimOut: splitPoint };
  const second: TimelineClip = { ...hit.clip, id: newId(), trimIn: splitPoint };
  if (hasSplitAvTrim(hit.clip) || hit.clip.audioTrimIn != null || hit.clip.audioTrimOut != null) {
    const audioSplit = effectiveAudioTrim(hit.clip).trimIn + hit.localTime;
    first.audioTrimOut = audioSplit;
    second.audioTrimIn = audioSplit;
  }
  const rebuilt = state.clips.flatMap((c) => (c.id === hit.clip.id ? [first, second] : [c]));
  const a1Clips = syncA1(state, rebuilt);
  const transitions = stripTransitionsForClip(state.transitions, hit.clip.id);
  return focusProgram({
    ...state,
    clips: rebuilt,
    a1Clips,
    transitions,
    selectedClipId: second.id,
    selectedTransitionId: null,
    playhead: time,
  });
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "ADD_ASSET":
      return { ...state, assets: [...state.assets, action.asset] };
    case "UPDATE_ASSET":
      return {
        ...state,
        assets: state.assets.map((a) => (a.id === action.asset.id ? action.asset : a)),
      };
    case "ADD_CLIP": {
      const asset = state.assets.find((a) => a.id === action.clip.assetId);
      const clip = withDefaultAudioLink(action.clip, asset);
      const nextClips = [...state.clips, clip];
      return focusProgram({
        ...state,
        clips: nextClips,
        a1Clips: syncA1(state, nextClips),
        selectedClipId: clip.id,
      });
    }
    case "SELECT_CLIP":
      return focusProgram(state, {
        selectedClipId: action.id,
        selectedTransitionId: null,
        selectedMarkerId: null,
      });
    case "SELECT_TRANSITION":
      return focusProgram(state, {
        selectedTransitionId: action.id,
        selectedClipId: null,
        selectedMarkerId: null,
      });
    case "SET_SEQUENCE_FPS":
      return state.sequenceFps === action.fps ? state : { ...state, sequenceFps: action.fps };
    case "ADD_CROSS_DISSOLVE":
      return reducer(state, {
        type: "ADD_TRANSITION",
        leadingClipId: action.leadingClipId,
        transitionType: "crossDissolve",
      });
    case "ADD_TRANSITION": {
      if (!computeCanEditTransitions(state.activeMonitor, state.selectedClipId, state.selectedTransitionId)) {
        return state;
      }
      const pair = adjacentClipPairAt(state.clips, action.leadingClipId);
      if (!pair) return state;
      if (findTransitionBetween(state.transitions, pair.leading.id, pair.trailing.id)) return state;
      const durationFrames = clampTransitionFrames(
        DEFAULT_CROSS_DISSOLVE_FRAMES,
        pair.leading,
        pair.trailing,
        state.sequenceFps,
      );
      const transition: TimelineTransition = {
        id: newId(),
        type: action.transitionType,
        leadingClipId: pair.leading.id,
        trailingClipId: pair.trailing.id,
        durationFrames,
      };
      return focusProgram({
        ...state,
        transitions: [...state.transitions, transition],
        selectedTransitionId: transition.id,
        selectedClipId: null,
      });
    }
    case "SET_TRANSITION_TYPE": {
      if (
        !computeCanEditTransitions(state.activeMonitor, state.selectedClipId, state.selectedTransitionId)
      ) {
        return state;
      }
      const transitions = state.transitions.map((t) =>
        t.id === action.id ? { ...t, type: action.transitionType } : t,
      );
      return { ...state, transitions };
    }
    case "UPDATE_TRANSITION": {
      const existing = state.transitions.find((t) => t.id === action.id);
      if (!existing) return state;
      if (
        !computeCanEditTransitions(state.activeMonitor, state.selectedClipId, state.selectedTransitionId)
      ) {
        return state;
      }
      const leading = state.clips.find((c) => c.id === existing.leadingClipId);
      const trailing = state.clips.find((c) => c.id === existing.trailingClipId);
      if (!leading || !trailing || !isTimelineClip(leading) || !isTimelineClip(trailing)) {
        return state;
      }
      const durationFrames = clampTransitionFrames(
        action.durationFrames,
        leading,
        trailing,
        state.sequenceFps,
      );
      const transitions = state.transitions.map((t) =>
        t.id === action.id ? { ...t, durationFrames } : t,
      );
      return { ...state, transitions };
    }
    case "REMOVE_TRANSITION": {
      if (!computeCanEditTransitions(state.activeMonitor, state.selectedClipId, state.selectedTransitionId)) {
        return state;
      }
      return {
        ...state,
        transitions: state.transitions.filter((t) => t.id !== action.id),
        selectedTransitionId:
          state.selectedTransitionId === action.id ? null : state.selectedTransitionId,
      };
    }
    case "SET_PLAYHEAD": {
      const timelineDuration = mainTimelineDuration(state);
      return { ...state, playhead: Math.max(0, Math.min(action.time, timelineDuration)) };
    }
    case "SET_PLAYING":
      return {
        ...state,
        isPlaying: action.playing,
        programPlaybackRate: action.playing ? action.rate ?? 1 : 1,
        sourceIsPlaying: action.playing ? false : state.sourceIsPlaying,
        sourcePlaybackRate: action.playing ? 1 : state.sourcePlaybackRate,
      };
    case "SET_ACTIVE_MONITOR":
      return {
        ...state,
        activeMonitor: action.monitor,
        isPlaying: action.monitor === "source" ? false : state.isPlaying,
        sourceIsPlaying: action.monitor === "program" ? false : state.sourceIsPlaying,
      };
    case "LOAD_SOURCE_ASSET":
      return focusSource(state, action.assetId);
    case "SET_SOURCE_PLAYHEAD": {
      const dur = sourceDurationFor(state);
      return { ...state, sourcePlayhead: Math.max(0, Math.min(action.time, dur)) };
    }
    case "SET_SOURCE_PLAYING":
      return {
        ...state,
        sourceIsPlaying: action.playing,
        sourcePlaybackRate: action.playing ? action.rate ?? 1 : 1,
        isPlaying: action.playing ? false : state.isPlaying,
        programPlaybackRate: action.playing ? 1 : state.programPlaybackRate,
      };
    case "SET_SOURCE_MARK_IN":
      return { ...state, sourceMarks: { ...state.sourceMarks, markIn: state.sourcePlayhead } };
    case "SET_SOURCE_MARK_OUT":
      return { ...state, sourceMarks: { ...state.sourceMarks, markOut: state.sourcePlayhead } };
    case "INSERT_SOURCE_AT_PLAYHEAD": {
      const asset = state.sourceAssetId ? state.assets.find((a) => a.id === state.sourceAssetId) : undefined;
      return asset ? placeClipOnTimeline(state, asset, state.sourceMarks, "insert") : state;
    }
    case "OVERWRITE_SOURCE_AT_PLAYHEAD": {
      const asset = state.sourceAssetId ? state.assets.find((a) => a.id === state.sourceAssetId) : undefined;
      return asset ? placeClipOnTimeline(state, asset, state.sourceMarks, "overwrite") : state;
    }
    case "RIPPLE_OVERWRITE_SOURCE_AT_PLAYHEAD": {
      const incoming = timelineClipFromSourceState(state);
      if (!incoming) return state;
      const hitBefore = clipAtTimelineTime(state.clips, state.playhead);
      if (!hitBefore) return state;
      const asset = sourceVideoAsset(state);
      const nextClips = rippleOverwriteAtPlayhead(
        state.clips,
        state.playhead,
        incoming,
        asset?.duration,
      );
      const a1Clips = syncA1(state, nextClips);
      return focusProgram({
        ...state,
        clips: nextClips,
        a1Clips,
        selectedClipId: hitBefore.clip.id,
        playhead: state.playhead,
      });
    }
    case "PLACE_SOURCE_ON_V2_AT_PLAYHEAD": {
      const asset = sourceVideoAsset(state);
      return asset ? placeClipOnV2(state, asset, state.sourceMarks) : state;
    }
    case "REPLACE_SOURCE_IN_SELECTED_CLIP": {
      const targetId = action.clipId ?? state.selectedClipId;
      if (!computeCanEditClip(state.activeMonitor, targetId)) return state;
      if (!targetId) return state;
      const incoming = timelineClipFromSourceState(state);
      if (!incoming) return state;
      const asset = sourceVideoAsset(state);
      const nextClips = replaceClipWithSource(
        state.clips,
        targetId,
        incoming,
        true,
        asset?.duration,
      );
      if (nextClips === state.clips) return state;
      const a1Clips = syncA1(state, nextClips);
      return focusProgram({
        ...state,
        clips: nextClips,
        a1Clips,
        selectedClipId: targetId,
      });
    }
    case "PLACE_ASSET_ON_TIMELINE": {
      const asset = state.assets.find((a) => a.id === action.assetId);
      if (!asset) return state;
      return placeClipOnTimeline(
        state,
        asset,
        marksForAssetPlacement(state, action.assetId),
        action.mode === "append" ? "append" : "at_playhead",
      );
    }
    case "PLACE_ASSET_ON_A1": {
      const asset = state.assets.find((a) => a.id === action.assetId);
      if (!asset || !asset.hasAudio) return state;
      return placeAudioOnA1(
        state,
        asset,
        marksForAssetPlacement(state, action.assetId),
        action.mode,
      );
    }
    case "PLACE_ASSET_ON_V2": {
      const asset = state.assets.find((a) => a.id === action.assetId);
      if (!asset?.hasVideo) return state;
      return placeClipOnV2(state, asset, marksForAssetPlacement(state, action.assetId));
    }
    case "ADD_TEXT_ON_V2_AT_PLAYHEAD":
      return addTextOnV2AtTime(state, state.playhead, action.durationSecs ?? 3);
    case "ADD_TEXT_ON_V2_AT_TIME":
      return addTextOnV2AtTime(state, action.time, action.durationSecs ?? 3);
    case "UPDATE_TEXT_CLIP": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      if (state.videoTrackFlags.v2Locked) return state;
      const v2Clips = state.v2Clips.map((item) => {
        if (!isTextClip(item) || item.id !== action.id) return item;
        const next = { ...item, style: { ...item.style, ...action.patch } };
        if (action.patch.trimOut !== undefined) {
          next.trimOut = Math.max(item.trimIn + 0.5, action.patch.trimOut);
        }
        return next;
      });
      return { ...state, v2Clips };
    }
    case "SET_VIDEO_TRACK_FLAG": {
      const key =
        action.track === "v1"
          ? action.flag === "hidden"
            ? "v1Hidden"
            : "v1Locked"
          : action.flag === "hidden"
            ? "v2Hidden"
            : "v2Locked";
      return {
        ...state,
        videoTrackFlags: { ...state.videoTrackFlags, [key]: action.value },
      };
    }
    case "DETACH_AUDIO": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const detached = detachAudioForClip(state.clips, state.a1Clips, action.videoClipId);
      return { ...state, clips: detached.v1, a1Clips: detached.a1 };
    }
    case "SET_A1_SOLO":
      return { ...state, a1Solo: action.solo };
    case "UPDATE_A1_CLIP": {
      if (!canEditTimelineSelection(state.activeMonitor, state.selectedClipId)) return state;
      const a1Clips = state.a1Clips.map((item) => {
        if (item.id !== action.id || !isA1Clip(item)) return item;
        if (item.linkState === "linked") return item;
        return { ...item, ...action.patch };
      });
      return { ...state, a1Clips };
    }
    case "UPDATE_CLIP": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const textOnV2 = state.v2Clips.find((c) => c.id === action.id);
      if (textOnV2 && isTextClip(textOnV2)) return state;
      const track = findClipTrack(action.id, state.clips, state.v2Clips);
      if (track === "v2" && state.videoTrackFlags.v2Locked) return state;
      if (track === "v1" && state.videoTrackFlags.v1Locked) return state;
      const items = track === "v2" ? state.v2Clips : state.clips;
      const item = items.find((c) => c.id === action.id);
      const asset =
        item && isTimelineClip(item)
          ? state.assets.find((a) => a.id === item.assetId)
          : undefined;
      const srcDur = asset?.duration;
      let nextItems: TimelineTrackItem[];
      const hasAudioTrimPatch =
        action.patch.audioTrimIn !== undefined || action.patch.audioTrimOut !== undefined;
      if (track === "v2") {
        nextItems = items.map((c) => {
          if (c.id !== action.id || !isTimelineClip(c)) return c;
          const videoPatch = { ...action.patch };
          delete videoPatch.audioTrimIn;
          delete videoPatch.audioTrimOut;
          return Object.keys(videoPatch).length > 0 ? clampClipTrim(c, videoPatch, srcDur) : c;
        });
        const nextState = { ...state, v2Clips: nextItems };
        return {
          ...nextState,
          playhead: Math.min(state.playhead, mainTimelineDuration(nextState)),
        };
      }
      if (action.rippleTrim && action.patch.trimIn !== undefined) {
        nextItems = applyRippleTrimIn(state.clips, action.id, action.patch.trimIn, srcDur, newId);
      } else if (action.rippleTrim) {
        nextItems = applyRippleTrimOut(state.clips, action.id, action.patch, srcDur);
      } else {
        nextItems = state.clips.map((c) => {
          if (c.id !== action.id || !isTimelineClip(c)) return c;
          let next = c;
          if (hasAudioTrimPatch) {
            const audioPatch = clampAudioTrimPatch(c, action.patch, srcDur);
            next = { ...c, ...audioPatch };
          }
          const videoPatch = { ...action.patch };
          delete videoPatch.audioTrimIn;
          delete videoPatch.audioTrimOut;
          if (Object.keys(videoPatch).length > 0) {
            next = clampClipTrim(next, videoPatch, srcDur);
          }
          return next;
        });
      }
      const mergedA1 = syncA1({ ...state, clips: nextItems }, nextItems);
      const nextState = { ...state, clips: nextItems, a1Clips: mergedA1 };
      return {
        ...nextState,
        playhead: Math.min(state.playhead, mainTimelineDuration(nextState)),
      };
    }
    case "DELETE_CLIP": {
      if (!canEditTimelineSelection(state.activeMonitor, state.selectedClipId)) return state;
      if (state.selectedClipId !== action.id) return state;
      const a1Only = state.a1Clips.find((c) => c.id === action.id);
      if (a1Only && isA1Clip(a1Only)) {
        const a1Clips = state.a1Clips.filter((c) => c.id !== action.id);
        return {
          ...state,
          a1Clips,
          selectedClipId: null,
          playhead: Math.min(
            state.playhead,
            mainTimelineDuration({ ...state, a1Clips }),
          ),
        };
      }
      const v2Track = findClipTrack(action.id, state.clips, state.v2Clips);
      if (v2Track === "v2") {
        if (state.videoTrackFlags.v2Locked) return state;
        const target = state.v2Clips.find((c) => c.id === action.id);
        let v2Clips = state.v2Clips;
        if (target && isTimelineGap(target)) {
          v2Clips = rippleCloseAllGaps(state.v2Clips);
        } else if (action.mode === "lift") {
          v2Clips = liftDeleteAt(state.v2Clips, action.id, newId);
        } else {
          v2Clips = rippleDeleteAt(state.v2Clips, action.id);
        }
        const nextState = { ...state, v2Clips, selectedClipId: null };
        return {
          ...nextState,
          playhead: Math.min(state.playhead, mainTimelineDuration(nextState)),
        };
      }
      if (state.videoTrackFlags.v1Locked) return state;
      const target = state.clips.find((c) => c.id === action.id);
      let clips = state.clips;
      if (target && isTimelineGap(target)) {
        clips = rippleCloseAllGaps(state.clips);
      } else if (action.mode === "lift") {
        clips = liftDeleteAt(state.clips, action.id, newId);
      } else {
        clips = rippleDeleteAt(state.clips, action.id);
      }
      const transitions = pruneTransitionsToTimeline(clips, stripTransitionsForClip(state.transitions, action.id));
      const a1Clips = syncA1({ ...state, clips }, clips);
      const nextState = { ...state, clips, a1Clips, transitions, selectedClipId: null };
      return {
        ...nextState,
        playhead: Math.min(state.playhead, mainTimelineDuration(nextState)),
      };
    }
    case "CLOSE_ALL_GAPS": {
      if (!canEditTimelineSelection(state.activeMonitor, state.selectedClipId)) return state;
      const selected = state.clips.find((c) => c.id === state.selectedClipId);
      if (!selected || !isTimelineGap(selected)) return state;
      const clips = rippleCloseAllGaps(state.clips);
      const transitions = pruneTransitionsToTimeline(clips, state.transitions);
      const a1Clips = syncA1({ ...state, clips }, clips);
      const nextState = { ...state, clips, a1Clips, transitions, selectedClipId: null };
      return {
        ...nextState,
        playhead: Math.min(state.playhead, mainTimelineDuration(nextState)),
      };
    }
    case "MOVE_CLIP": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const clipIndices = state.clips
        .map((item, index) => (isTimelineClip(item) ? index : -1))
        .filter((i) => i >= 0);
      const idx = state.clips.findIndex((c) => c.id === action.id);
      if (idx < 0 || !isTimelineClip(state.clips[idx])) return state;
      const posInClips = clipIndices.indexOf(idx);
      if (posInClips < 0) return state;
      const nextPos = posInClips + action.direction;
      if (nextPos < 0 || nextPos >= clipIndices.length) return state;
      const swapWith = clipIndices[nextPos];
      const clips = [...state.clips];
      const tmp = clips[idx];
      clips[idx] = clips[swapWith];
      clips[swapWith] = tmp;
      const a1Clips = [...state.a1Clips];
      if (a1Clips[idx] !== undefined && a1Clips[swapWith] !== undefined) {
        const aTmp = a1Clips[idx];
        a1Clips[idx] = a1Clips[swapWith];
        a1Clips[swapWith] = aTmp;
      } else {
        const transitions = pruneTransitionsToTimeline(clips, state.transitions);
        return { ...state, clips, a1Clips: syncA1({ ...state, clips }, clips), transitions };
      }
      const transitions = pruneTransitionsToTimeline(clips, state.transitions);
      return { ...state, clips, a1Clips, transitions };
    }
    case "SPLIT_AT_PLAYHEAD":
      return splitAtTimelineTime(state, state.playhead);
    case "SPLIT_AT_TIME":
      return splitAtTimelineTime(state, action.time);
    case "REPLACE_PROJECT": {
      const a1Clips =
        action.a1Clips?.length
          ? action.a1Clips
          : mirrorA1ToV1(action.clips, [], action.assets, newId);
      return {
        ...state,
        assets: action.assets,
        clips: action.clips,
        v2Clips: action.v2Clips ?? [],
        videoTrackFlags: action.videoTrackFlags ?? { ...DEFAULT_VIDEO_TRACK_FLAGS },
        a1Clips,
        transitions: action.transitions?.length ? [...action.transitions] : [],
        a1Solo: action.a1Solo ?? false,
        a1TrackExpanded: false,
        selectedClipId: null,
        selectedTransitionId: null,
        sequenceFps: action.sequenceFps ?? state.sequenceFps,
        sourceAssetId: null,
        activeMonitor: "program",
        playhead: 0,
        sourcePlayhead: 0,
        isPlaying: false,
        sourceIsPlaying: false,
        programPlaybackRate: 1,
        sourcePlaybackRate: 1,
        sourceMarks: { markIn: null, markOut: null },
        markers: action.markers?.map((m) => ({ ...m })) ?? [],
        exportRange: action.exportRange
          ? { ...action.exportRange }
          : { ...EMPTY_EXPORT_RANGE },
        selectedMarkerId: null,
      };
    }
    case "ADD_MARKER": {
      const dur = mainTimelineDuration(state);
      const time = Math.max(0, Math.min(action.time ?? state.playhead, dur));
      const marker: SequenceMarker = {
        id: newId(),
        time,
        name: defaultMarkerName(state.markers),
        color: action.color ?? "green",
      };
      return focusProgram(state, {
        markers: markersSorted([...state.markers, marker]),
        selectedMarkerId: marker.id,
        selectedClipId: null,
        selectedTransitionId: null,
      });
    }
    case "UPDATE_MARKER": {
      const idx = state.markers.findIndex((m) => m.id === action.id);
      if (idx < 0) return state;
      const dur = mainTimelineDuration(state);
      const prev = state.markers[idx]!;
      const next: SequenceMarker = {
        ...prev,
        ...action.patch,
        time:
          action.patch.time !== undefined
            ? Math.max(0, Math.min(action.patch.time, dur))
            : prev.time,
      };
      const markers = [...state.markers];
      markers[idx] = next;
      return { ...state, markers: markersSorted(markers) };
    }
    case "DELETE_MARKER":
      return {
        ...state,
        markers: state.markers.filter((m) => m.id !== action.id),
        selectedMarkerId:
          state.selectedMarkerId === action.id ? null : state.selectedMarkerId,
      };
    case "SELECT_MARKER":
      return focusProgram(state, {
        selectedMarkerId: action.id,
        selectedClipId: null,
        selectedTransitionId: null,
      });
    case "GO_TO_MARKER": {
      const marker = state.markers.find((m) => m.id === action.id);
      if (!marker) return state;
      return focusProgram(state, {
        playhead: marker.time,
        isPlaying: false,
        selectedMarkerId: marker.id,
      });
    }
    case "GO_TO_NEXT_MARKER": {
      const sorted = markersSorted(state.markers);
      const next = sorted.find((m) => m.time > state.playhead + 1e-6);
      if (!next) return state;
      return focusProgram(state, {
        playhead: next.time,
        isPlaying: false,
        selectedMarkerId: next.id,
      });
    }
    case "GO_TO_PREV_MARKER": {
      const sorted = markersSorted(state.markers);
      let prev: SequenceMarker | null = null;
      for (let i = sorted.length - 1; i >= 0; i--) {
        const m = sorted[i]!;
        if (m.time < state.playhead - 1e-6) {
          prev = m;
          break;
        }
      }
      if (!prev) return state;
      return focusProgram(state, {
        playhead: prev.time,
        isPlaying: false,
        selectedMarkerId: prev.id,
      });
    }
    case "SET_EXPORT_IN": {
      const dur = mainTimelineDuration(state);
      const t = Math.max(0, Math.min(action.time ?? state.playhead, dur));
      let exportOut = state.exportRange.exportOut;
      if (exportOut != null && exportOut <= t + 1e-4) {
        exportOut = Math.min(dur, t + 0.1);
      }
      return { ...state, exportRange: { exportIn: t, exportOut } };
    }
    case "SET_EXPORT_OUT": {
      const dur = mainTimelineDuration(state);
      const t = Math.max(0, Math.min(action.time ?? state.playhead, dur));
      let exportIn = state.exportRange.exportIn;
      if (exportIn != null && t <= exportIn + 1e-4) {
        exportIn = Math.max(0, t - 0.1);
      }
      return { ...state, exportRange: { exportIn, exportOut: t } };
    }
    case "CLEAR_EXPORT_RANGE":
      return { ...state, exportRange: { ...EMPTY_EXPORT_RANGE } };
    case "SET_A1_TRACK_EXPANDED":
      return { ...state, a1TrackExpanded: action.expanded };
    case "SET_TIMELINE_ZOOM":
      return {
        ...state,
        timelineZoomPercent: Math.min(300, Math.max(25, action.percent)),
      };
    case "SET_SNAP_ENABLED":
      return { ...state, snapEnabled: action.enabled };
    case "TOGGLE_SNAP":
      return { ...state, snapEnabled: !state.snapEnabled };
    case "SET_TIMELINE_TOOL":
      return { ...state, timelineTool: action.tool };
    case "ROLLING_EDIT": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const leftIdx = state.clips.findIndex((c) => c.id === action.leftId);
      const rightIdx = state.clips.findIndex((c) => c.id === action.rightId);
      if (leftIdx < 0 || rightIdx < 0 || rightIdx !== leftIdx + 1) return state;
      const leftClip = state.clips[leftIdx];
      const rightClip = state.clips[rightIdx];
      if (!isTimelineClip(leftClip) || !isTimelineClip(rightClip)) return state;
      const srcL = state.assets.find((a) => a.id === leftClip.assetId)?.duration;
      const srcR = state.assets.find((a) => a.id === rightClip.assetId)?.duration;
      let clips = [...state.clips];
      clips[leftIdx] = clampClipTrim(leftClip, { trimOut: action.leftTrimOut }, srcL);
      clips[rightIdx] = clampClipTrim(rightClip, { trimIn: action.rightTrimIn }, srcR);
      const leftDur = clipDuration(clips[leftIdx] as TimelineClip);
      const rightDur = clipDuration(clips[rightIdx] as TimelineClip);
      if (leftDur < 0.1 || rightDur < 0.1) return state;
      const a1Clips = syncA1({ ...state, clips }, clips);
      return { ...state, clips, a1Clips };
    }
    case "EXTEND_CLIP_TO_PLAYHEAD": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const clipId = action.clipId ?? state.selectedClipId;
      if (!clipId) return state;
      const item = state.clips.find((c) => c.id === clipId);
      if (!item || !isTimelineClip(item)) return state;
      const srcDur = state.assets.find((a) => a.id === item.assetId)?.duration;
      const clips = extendClipToPlayhead(state.clips, clipId, state.playhead, srcDur);
      const a1Clips = syncA1({ ...state, clips }, clips);
      const nextState = { ...state, clips, a1Clips };
      return {
        ...nextState,
        playhead: Math.min(state.playhead, mainTimelineDuration(nextState)),
      };
    }
    case "SLIP_EDIT": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      if (state.selectedClipId !== action.clipId) return state;
      const idx = state.clips.findIndex((c) => c.id === action.clipId);
      if (idx < 0) return state;
      const item = state.clips[idx];
      if (!isTimelineClip(item)) return state;
      const srcDur = state.assets.find((a) => a.id === item.assetId)?.duration;
      const base: TimelineClip = {
        ...item,
        trimIn: action.initialTrimIn,
        trimOut: action.initialTrimOut,
        audioTrimIn: action.initialAudioTrimIn,
        audioTrimOut: action.initialAudioTrimOut,
      };
      const slipped = slipClip(base, action.delta, srcDur);
      if (slipped === item) return state;
      const clips = [...state.clips];
      clips[idx] = slipped;
      const a1Clips = syncA1({ ...state, clips }, clips);
      return { ...state, clips, a1Clips };
    }
    case "SLIDE_EDIT": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      if (state.selectedClipId !== action.clipId) return state;
      const neighbors = findSlideNeighbors(state.clips, action.clipId);
      if (
        !neighbors ||
        neighbors.prev.id !== action.prevId ||
        neighbors.next.id !== action.nextId
      ) {
        return state;
      }
      const srcPrev = state.assets.find((a) => a.id === neighbors.prev.assetId)?.duration;
      const srcNext = state.assets.find((a) => a.id === neighbors.next.assetId)?.duration;
      const clips = applySlideEdit(
        state.clips,
        neighbors.prevIndex,
        neighbors.nextIndex,
        action.initialPrevTrimOut,
        action.initialNextTrimIn,
        action.delta,
        srcPrev,
        srcNext,
      );
      if (clips === state.clips) return state;
      const a1Clips = syncA1({ ...state, clips }, clips);
      return { ...state, clips, a1Clips };
    }
    case "RESTORE_UNDO_SNAPSHOT":
      return {
        ...state,
        clips: action.clips,
        v2Clips: action.v2Clips,
        a1Clips: action.a1Clips,
        transitions: action.transitions,
        markers: action.markers,
        exportRange: action.exportRange,
        selectedClipId: action.selectedClipId,
        selectedTransitionId: action.selectedTransitionId,
        selectedMarkerId: action.selectedMarkerId,
        playhead: Math.min(
          state.playhead,
          Math.max(
            timelineMaxDuration(
              action.clips,
              action.v2Clips,
              action.transitions,
              state.sequenceFps,
            ),
            totalA1Duration(action.a1Clips),
          ),
        ),
      };
    default:
      return state;
  }
}

type RootState = {
  editor: State;
  history: CommandHistory;
};

type RootAction =
  | { type: "EDITOR"; action: Action }
  | { type: "UNDO" }
  | { type: "REDO" };

function rootReducer(state: RootState, rootAction: RootAction): RootState {
  if (rootAction.type === "UNDO") {
    const current = snapshotEditorState(
      state.editor.clips,
      state.editor.v2Clips,
      state.editor.a1Clips,
      state.editor.transitions,
      state.editor.markers,
      state.editor.exportRange,
      state.editor.selectedClipId,
      state.editor.selectedTransitionId,
      state.editor.selectedMarkerId,
    );
    const { history, snapshot } = undoHistory(state.history, current);
    if (!snapshot) return state;
    const editor = reducer(state.editor, {
      type: "RESTORE_UNDO_SNAPSHOT",
      clips: snapshot.clips,
      v2Clips: snapshot.v2Clips,
      a1Clips: snapshot.a1Clips,
      transitions: snapshot.transitions,
      markers: snapshot.markers,
      exportRange: snapshot.exportRange,
      selectedClipId: snapshot.selectedClipId,
      selectedTransitionId: snapshot.selectedTransitionId,
      selectedMarkerId: snapshot.selectedMarkerId,
    });
    return { editor, history };
  }
  if (rootAction.type === "REDO") {
    const current = snapshotEditorState(
      state.editor.clips,
      state.editor.v2Clips,
      state.editor.a1Clips,
      state.editor.transitions,
      state.editor.markers,
      state.editor.exportRange,
      state.editor.selectedClipId,
      state.editor.selectedTransitionId,
      state.editor.selectedMarkerId,
    );
    const { history, snapshot } = redoHistory(state.history, current);
    if (!snapshot) return state;
    const editor = reducer(state.editor, {
      type: "RESTORE_UNDO_SNAPSHOT",
      clips: snapshot.clips,
      v2Clips: snapshot.v2Clips,
      a1Clips: snapshot.a1Clips,
      transitions: snapshot.transitions,
      markers: snapshot.markers,
      exportRange: snapshot.exportRange,
      selectedClipId: snapshot.selectedClipId,
      selectedTransitionId: snapshot.selectedTransitionId,
      selectedMarkerId: snapshot.selectedMarkerId,
    });
    return { editor, history };
  }

  const action = rootAction.action;
  if (action.type === "REPLACE_PROJECT") {
    return {
      editor: reducer(state.editor, action),
      history: createCommandHistory(),
    };
  }

  let history = state.history;
  if (action.type === "CAPTURE_UNDO_CHECKPOINT") {
    const before = snapshotEditorState(
      state.editor.clips,
      state.editor.v2Clips,
      state.editor.a1Clips,
      state.editor.transitions,
      state.editor.markers,
      state.editor.exportRange,
      state.editor.selectedClipId,
      state.editor.selectedTransitionId,
      state.editor.selectedMarkerId,
    );
    return { editor: state.editor, history: pushUndoSnapshot(history, before) };
  }
  if (isUndoableEditorAction(action.type)) {
    const skip =
      (action.type === "UPDATE_CLIP" && action.skipHistory === true) ||
      (action.type === "UPDATE_TRANSITION" && action.skipHistory === true) ||
      (action.type === "ROLLING_EDIT" && action.skipHistory === true) ||
      (action.type === "SLIP_EDIT" && action.skipHistory === true) ||
      (action.type === "SLIDE_EDIT" && action.skipHistory === true);
    if (!skip) {
      const before = snapshotEditorState(
        state.editor.clips,
        state.editor.v2Clips,
        state.editor.a1Clips,
        state.editor.transitions,
        state.editor.markers,
        state.editor.exportRange,
        state.editor.selectedClipId,
        state.editor.selectedTransitionId,
        state.editor.selectedMarkerId,
      );
      history = pushUndoSnapshot(history, before);
    }
  }

  return {
    editor: reducer(state.editor, action),
    history,
  };
}

const INITIAL_EDITOR: State = {
  assets: [],
  clips: [],
  v2Clips: [],
  videoTrackFlags: { ...DEFAULT_VIDEO_TRACK_FLAGS },
  a1Clips: [],
  transitions: [],
  a1TrackExpanded: false,
  a1Solo: false,
  selectedClipId: null,
  selectedTransitionId: null,
  sequenceFps: 30,
  sourceAssetId: null,
  activeMonitor: "program",
  playhead: 0,
  sourcePlayhead: 0,
  isPlaying: false,
  sourceIsPlaying: false,
  programPlaybackRate: 1,
  sourcePlaybackRate: 1,
  sourceMarks: { markIn: null, markOut: null },
  timelineZoomPercent: 100,
  snapEnabled: false,
  timelineTool: "select",
  markers: [],
  exportRange: { ...EMPTY_EXPORT_RANGE },
  selectedMarkerId: null,
};

export function useEditor() {
  const [root, dispatchRoot] = useReducer(rootReducer, {
    editor: INITIAL_EDITOR,
    history: createCommandHistory(),
  });
  const state = root.editor;

  const dispatch = useCallback((action: Action) => {
    dispatchRoot({ type: "EDITOR", action });
  }, []);

  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const playheadRef = useRef(state.playhead);
  const sourcePlayheadRef = useRef(state.sourcePlayhead);
  const clipsRef = useRef(state.clips);
  const durationRef = useRef(0);
  const activeMonitorRef = useRef(state.activeMonitor);
  const sourceAssetIdRef = useRef(state.sourceAssetId);
  const assetsRef = useRef(state.assets);
  const programRateRef = useRef(state.programPlaybackRate);
  const sourceRateRef = useRef(state.sourcePlaybackRate);
  const programShuttleTapRef = useRef<ShuttleTap>({ direction: 1, stepIndex: 0 });
  const sourceShuttleTapRef = useRef<ShuttleTap>({ direction: 1, stepIndex: 0 });
  const programClipActiveRef = useRef(false);

  const duration = useMemo(
    () => mainTimelineDuration(state),
    [state.clips, state.v2Clips, state.a1Clips, state.transitions, state.sequenceFps],
  );
  const sourceAsset = useMemo(
    () => state.assets.find((a) => a.id === state.sourceAssetId) ?? null,
    [state.assets, state.sourceAssetId],
  );
  const sourceDuration = sourceAsset?.duration ?? 0;

  useEffect(() => {
    playheadRef.current = state.playhead;
    sourcePlayheadRef.current = state.sourcePlayhead;
    activeMonitorRef.current = state.activeMonitor;
    sourceAssetIdRef.current = state.sourceAssetId;
    assetsRef.current = state.assets;
  }, [state.playhead, state.sourcePlayhead, state.activeMonitor, state.sourceAssetId, state.assets]);

  useEffect(() => {
    programRateRef.current = state.programPlaybackRate;
    sourceRateRef.current = state.sourcePlaybackRate;
  }, [state.programPlaybackRate, state.sourcePlaybackRate]);

  useEffect(() => {
    clipsRef.current = state.clips;
    durationRef.current = duration;
  }, [state.clips, duration]);

  const selectedTextClip = useMemo(() => {
    const id = state.selectedClipId;
    if (!id) return null;
    const item = state.v2Clips.find((c) => c.id === id);
    return item && isTextClip(item) ? item : null;
  }, [state.v2Clips, state.selectedClipId]);
  const selectedClip = useMemo(() => {
    const id = state.selectedClipId;
    if (!id || selectedTextClip) return null;
    for (const track of [state.v2Clips, state.clips]) {
      const item = track.find((c) => c.id === id);
      if (item && isTimelineClip(item)) return item;
    }
    return null;
  }, [state.clips, state.v2Clips, state.selectedClipId, selectedTextClip]);
  const selectedGap = useMemo(() => {
    const id = state.selectedClipId;
    if (!id) return null;
    for (const track of [state.v2Clips, state.clips]) {
      const item = track.find((c) => c.id === id);
      if (item && isTimelineGap(item)) return item;
    }
    return null;
  }, [state.clips, state.v2Clips, state.selectedClipId]);
  const selectedA1Clip = useMemo(() => {
    const id = state.selectedClipId;
    if (!id) return null;
    const item = state.a1Clips.find((c) => c.id === id);
    return item && isA1Clip(item) ? item : null;
  }, [state.a1Clips, state.selectedClipId]);
  const a1PlayheadContext = useMemo(() => {
    let offset = 0;
    for (const item of state.a1Clips) {
      const len = trackItemDuration(item);
      if (isA1Clip(item) && state.playhead >= offset && state.playhead <= offset + len + 1e-6) {
        return {
          clip: item,
          timelineOffset: offset,
          sourceTime: item.trimIn + (state.playhead - offset),
        };
      }
      offset += len;
    }
    return null;
  }, [state.a1Clips, state.playhead]);
  const canEditClip = computeCanEditClip(state.activeMonitor, selectedClip?.id ?? null);
  const canEditTimelineSelectionFlag = canEditTimelineSelection(
    state.activeMonitor,
    state.selectedClipId,
  );
  const selectedTransition = useMemo(
    () => state.transitions.find((t) => t.id === state.selectedTransitionId) ?? null,
    [state.transitions, state.selectedTransitionId],
  );
  const canEditTransitions = computeCanEditTransitions(
    state.activeMonitor,
    state.selectedClipId,
    state.selectedTransitionId,
  );

  const programStack = useMemo(
    () =>
      programStackAtTime(
        state.clips,
        state.v2Clips,
        state.playhead,
        state.transitions,
        state.sequenceFps,
        !state.videoTrackFlags.v1Hidden,
        !state.videoTrackFlags.v2Hidden,
      ),
    [
      state.clips,
      state.v2Clips,
      state.playhead,
      state.transitions,
      state.sequenceFps,
      state.videoTrackFlags.v1Hidden,
      state.videoTrackFlags.v2Hidden,
    ],
  );

  const transitionBlend = useMemo((): TransitionPreviewBlend | null => {
    if (state.videoTrackFlags.v1Hidden) return null;
    const preview = transitionPreviewAtTime(
      state.clips,
      state.playhead,
      state.transitions,
      state.sequenceFps,
    );
    return preview.mode === "blend" ? preview : null;
  }, [
    state.clips,
    state.playhead,
    state.transitions,
    state.sequenceFps,
    state.videoTrackFlags.v1Hidden,
  ]);

  const playheadContext = useMemo(() => {
    if (transitionBlend) {
      const audioHit =
        transitionBlend.progress > 0.5 ? transitionBlend.incoming : transitionBlend.outgoing;
      const localTime = audioHit.sourceTime - audioHit.clip.trimIn;
      return {
        clip: audioHit.clip,
        timelineOffset: audioHit.timelineOffset,
        localTime,
        sourceTime: audioHit.sourceTime,
      };
    }
    const base = programStack.v1 ?? programStack.v2;
    if (!base) return null;
    const localTime = isTextClip(base.clip)
      ? base.sourceTime
      : base.sourceTime - base.clip.trimIn;
    return {
      clip: base.clip,
      timelineOffset: base.timelineOffset,
      localTime,
      sourceTime: base.sourceTime,
    };
  }, [programStack, transitionBlend]);

  const programOverlayContext = programStack.v2;

  useEffect(() => {
    programClipActiveRef.current = programStack.v1 != null || programStack.v2 != null;
  }, [programStack]);

  const tick = useCallback((now: number) => {
    if (lastTickRef.current == null) lastTickRef.current = now;
    const dt = (now - lastTickRef.current) / 1000;
    lastTickRef.current = now;

    if (activeMonitorRef.current === "source") {
      const asset = assetsRef.current.find((a) => a.id === sourceAssetIdRef.current);
      const previewDuration = asset?.duration ?? 0;
      const current = sourcePlayheadRef.current;
      const next = current + dt * sourceRateRef.current;
      if (next >= previewDuration && sourceRateRef.current > 0) {
        sourcePlayheadRef.current = previewDuration;
        dispatch({ type: "SET_SOURCE_PLAYHEAD", time: previewDuration });
        dispatch({ type: "SET_SOURCE_PLAYING", playing: false });
        lastTickRef.current = null;
        rafRef.current = null;
        return;
      }
      if (next <= 0 && sourceRateRef.current < 0) {
        sourcePlayheadRef.current = 0;
        dispatch({ type: "SET_SOURCE_PLAYHEAD", time: 0 });
        dispatch({ type: "SET_SOURCE_PLAYING", playing: false });
        lastTickRef.current = null;
        rafRef.current = null;
        return;
      }
      const clamped = Math.max(0, Math.min(next, previewDuration));
      sourcePlayheadRef.current = clamped;
      dispatch({ type: "SET_SOURCE_PLAYHEAD", time: clamped });
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    const rate = programRateRef.current;
    if (rate > 0 && programClipActiveRef.current) {
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    const clips = clipsRef.current;
    const timelineDuration = durationRef.current;
    const current = playheadRef.current;
    let next = current + dt * rate;
    if (next >= timelineDuration && programRateRef.current > 0) {
      playheadRef.current = timelineDuration;
      dispatch({ type: "SET_PLAYHEAD", time: timelineDuration });
      dispatch({ type: "SET_PLAYING", playing: false });
      lastTickRef.current = null;
      rafRef.current = null;
      return;
    }
    if (next <= 0 && programRateRef.current < 0) {
      playheadRef.current = 0;
      dispatch({ type: "SET_PLAYHEAD", time: 0 });
      dispatch({ type: "SET_PLAYING", playing: false });
      lastTickRef.current = null;
      rafRef.current = null;
      return;
    }
    let offset = 0;
    for (const clip of clips) {
      const len = trackItemDuration(clip);
      const clipEnd = offset + len;
      if (
        programRateRef.current > 0 &&
        current < clipEnd + 1e-6 &&
        next > clipEnd - 1e-6
      ) {
        next = clipEnd + 1e-4;
        break;
      }
      offset += len;
    }
    next = Math.max(0, Math.min(next, timelineDuration));
    playheadRef.current = next;
    dispatch({ type: "SET_PLAYHEAD", time: next });
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const syncTransportRaf = useCallback(
    (playing: boolean) => {
      if (playing) {
        lastTickRef.current = null;
        rafRef.current = requestAnimationFrame(tick);
      } else if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        lastTickRef.current = null;
      }
    },
    [tick],
  );

  const resolveShuttleRate = useCallback(
    (
      tapRef: { current: ShuttleTap },
      key: "j" | "k" | "l",
      isPlayingNow: boolean,
      rateNow: number,
    ): { playing: boolean; rate: number } => {
      if (key === "k") {
        tapRef.current = { direction: 1, stepIndex: 0 };
        return { playing: false, rate: 1 };
      }
      const direction: -1 | 1 = key === "j" ? -1 : 1;
      const sameDirectionShuttle = isPlayingNow && Math.sign(rateNow) === direction;
      const stepIndex = sameDirectionShuttle
        ? Math.min(tapRef.current.stepIndex + 1, SHUTTLE_SPEED_STEPS.length - 1)
        : 0;
      tapRef.current = { direction, stepIndex };
      const magnitude = SHUTTLE_SPEED_STEPS[stepIndex];
      return { playing: true, rate: direction * magnitude };
    },
    [],
  );

  const setPlaying = useCallback(
    (playing: boolean, rate = 1) => {
      dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "program" });
      if (!playing) programShuttleTapRef.current = { direction: 1, stepIndex: 0 };
      else if (rate === 1) programShuttleTapRef.current = { direction: 1, stepIndex: 0 };
      dispatch({ type: "SET_PLAYING", playing, rate: playing ? rate : undefined });
      syncTransportRaf(playing);
    },
    [syncTransportRaf],
  );

  const setSourcePlaying = useCallback(
    (playing: boolean, rate = 1) => {
      dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "source" });
      if (!playing) sourceShuttleTapRef.current = { direction: 1, stepIndex: 0 };
      else if (rate === 1) sourceShuttleTapRef.current = { direction: 1, stepIndex: 0 };
      dispatch({ type: "SET_SOURCE_PLAYING", playing, rate: playing ? rate : undefined });
      syncTransportRaf(playing);
    },
    [syncTransportRaf],
  );

  const shuttleProgram = useCallback(
    (key: "j" | "k" | "l") => {
      const { playing, rate } = resolveShuttleRate(
        programShuttleTapRef,
        key,
        state.isPlaying,
        state.programPlaybackRate,
      );
      setPlaying(playing, rate);
    },
    [resolveShuttleRate, setPlaying, state.isPlaying, state.programPlaybackRate],
  );

  const shuttleSource = useCallback(
    (key: "j" | "k" | "l") => {
      const { playing, rate } = resolveShuttleRate(
        sourceShuttleTapRef,
        key,
        state.sourceIsPlaying,
        state.sourcePlaybackRate,
      );
      setSourcePlaying(playing, rate);
    },
    [resolveShuttleRate, setSourcePlaying, state.sourceIsPlaying, state.sourcePlaybackRate],
  );

  const stepPlayheadFrames = useCallback(
    (deltaFrames: number, fps: number) => {
      const step = deltaFrames / Math.max(fps, 1);
      dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "program" });
      dispatch({ type: "SET_PLAYING", playing: false });
      syncTransportRaf(false);
      const next = Math.max(0, Math.min(playheadRef.current + step, durationRef.current));
      playheadRef.current = next;
      dispatch({ type: "SET_PLAYHEAD", time: next });
    },
    [syncTransportRaf],
  );

  const stepSourceFrames = useCallback(
    (deltaFrames: number, fps: number) => {
      const asset = assetsRef.current.find((a) => a.id === sourceAssetIdRef.current);
      const previewDuration = asset?.duration ?? 0;
      const step = deltaFrames / Math.max(fps, 1);
      dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "source" });
      dispatch({ type: "SET_SOURCE_PLAYING", playing: false });
      syncTransportRaf(false);
      const next = Math.max(0, Math.min(sourcePlayheadRef.current + step, previewDuration));
      sourcePlayheadRef.current = next;
      dispatch({ type: "SET_SOURCE_PLAYHEAD", time: next });
    },
    [syncTransportRaf],
  );

  const undo = useCallback(() => {
    dispatchRoot({ type: "UNDO" });
  }, []);

  const redo = useCallback(() => {
    dispatchRoot({ type: "REDO" });
  }, []);

  const canUndo = root.history.past.length > 0;
  const canRedo = root.history.future.length > 0;

  return {
    state,
    dispatch,
    undo,
    redo,
    canUndo,
    canRedo,
    duration,
    sourceAsset,
    sourceDuration,
    selectedClip,
    selectedTextClip,
    selectedA1Clip,
    selectedGap,
    canEditClip,
    canEditTimelineSelection: canEditTimelineSelectionFlag,
    transitions: state.transitions,
    selectedTransition,
    canEditTransitions,
    playheadContext,
    transitionBlend,
    programOverlayContext,
    a1PlayheadContext,
    setPlaying,
    setSourcePlaying,
    shuttleProgram,
    shuttleSource,
    stepPlayheadFrames,
    stepSourceFrames,
  };
}
