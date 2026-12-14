import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { canEditClip as computeCanEditClip } from "../lib/editGate";
import {
  insertClipAtPlayhead,
  overwriteClipAtPlayhead,
  timelineClipFromAsset,
} from "../lib/sourceTimelineEdit";
import { clampClipTrim } from "../lib/trim";
import { clipDuration, totalTimelineDuration } from "../lib/time";
import type { ActiveMonitor, MediaAsset, SourceIoMarks, TimelineClip } from "../types";

export type { ActiveMonitor };

type State = {
  assets: MediaAsset[];
  clips: TimelineClip[];
  selectedClipId: string | null;
  sourceAssetId: string | null;
  activeMonitor: ActiveMonitor;
  playhead: number;
  sourcePlayhead: number;
  isPlaying: boolean;
  sourceIsPlaying: boolean;
  sourceMarks: SourceIoMarks;
};

type Action =
  | { type: "ADD_ASSET"; asset: MediaAsset }
  | { type: "ADD_CLIP"; clip: TimelineClip }
  | { type: "SELECT_CLIP"; id: string | null }
  | { type: "SET_PLAYHEAD"; time: number }
  | { type: "SET_PLAYING"; playing: boolean }
  | { type: "UPDATE_CLIP"; id: string; patch: Partial<TimelineClip> }
  | { type: "DELETE_CLIP"; id: string }
  | { type: "MOVE_CLIP"; id: string; direction: -1 | 1 }
  | { type: "SPLIT_AT_PLAYHEAD" }
  | { type: "SPLIT_AT_TIME"; time: number }
  | { type: "SET_ACTIVE_MONITOR"; monitor: ActiveMonitor }
  | { type: "LOAD_SOURCE_ASSET"; assetId: string }
  | { type: "SET_SOURCE_PLAYHEAD"; time: number }
  | { type: "SET_SOURCE_PLAYING"; playing: boolean }
  | { type: "SET_SOURCE_MARK_IN" }
  | { type: "SET_SOURCE_MARK_OUT" }
  | { type: "INSERT_SOURCE_AT_PLAYHEAD" }
  | { type: "OVERWRITE_SOURCE_AT_PLAYHEAD" }
  | { type: "PLACE_ASSET_ON_TIMELINE"; assetId: string; mode: "append" | "at_playhead" }
  | { type: "REPLACE_PROJECT"; assets: MediaAsset[]; clips: TimelineClip[] };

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
    activeMonitor: "source",
    isPlaying: false,
  };
}


function marksForAssetPlacement(state: State, assetId: string): SourceIoMarks {
  if (state.sourceAssetId === assetId) return state.sourceMarks;
  return { markIn: null, markOut: null };
}

function placeClipOnTimeline(
  state: State,
  asset: MediaAsset,
  marks: SourceIoMarks,
  mode: "insert" | "overwrite" | "append" | "at_playhead",
): State {
  const clip = timelineClipFromAsset(asset, marks, newId());
  if (clipDuration(clip) <= 0) return state;
  if (mode === "append") {
    return focusProgram({
      ...state,
      clips: [...state.clips, clip],
      selectedClipId: clip.id,
      playhead: totalTimelineDuration(state.clips),
    });
  }
  const at = state.playhead;
  const nextClips =
    mode === "overwrite"
      ? overwriteClipAtPlayhead(state.clips, at, clip, newId)
      : insertClipAtPlayhead(state.clips, at, clip, newId);
  return focusProgram({ ...state, clips: nextClips, selectedClipId: clip.id, playhead: at });
}

function splitAtTimelineTime(state: State, time: number): State {
  if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
  const { clips } = state;
  let offset = 0;
  for (const clip of clips) {
    const len = clipDuration(clip);
    if (time > offset && time < offset + len) {
      const local = time - offset;
      const splitPoint = clip.trimIn + local;
      const first: TimelineClip = { ...clip, id: newId(), trimOut: splitPoint };
      const second: TimelineClip = { ...clip, id: newId(), trimIn: splitPoint };
      const rebuilt = clips.flatMap((c) => (c.id === clip.id ? [first, second] : [c]));
      return focusProgram({ ...state, clips: rebuilt, selectedClipId: second.id, playhead: time });
    }
    offset += len;
  }
  return state;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "ADD_ASSET":
      return { ...state, assets: [...state.assets, action.asset] };
    case "ADD_CLIP":
      return focusProgram({ ...state, clips: [...state.clips, action.clip], selectedClipId: action.clip.id });
    case "SELECT_CLIP":
      return focusProgram(state, { selectedClipId: action.id });
    case "SET_PLAYHEAD":
      return { ...state, playhead: Math.max(0, Math.min(action.time, totalTimelineDuration(state.clips))) };
    case "SET_PLAYING":
      return { ...state, isPlaying: action.playing, sourceIsPlaying: action.playing ? false : state.sourceIsPlaying };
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
      return { ...state, sourceIsPlaying: action.playing, isPlaying: action.playing ? false : state.isPlaying };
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
    case "UPDATE_CLIP": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const clips = state.clips.map((c) => {
        if (c.id !== action.id) return c;
        const asset = state.assets.find((a) => a.id === c.assetId);
        return clampClipTrim(c, action.patch, asset?.duration);
      });
      return { ...state, clips, playhead: Math.min(state.playhead, totalTimelineDuration(clips)) };
    }
    case "DELETE_CLIP": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const clips = state.clips.filter((c) => c.id !== action.id);
      return {
        ...state,
        clips,
        selectedClipId: state.selectedClipId === action.id ? null : state.selectedClipId,
        playhead: Math.min(state.playhead, totalTimelineDuration(clips)),
      };
    }
    case "MOVE_CLIP": {
      if (!computeCanEditClip(state.activeMonitor, state.selectedClipId)) return state;
      const idx = state.clips.findIndex((c) => c.id === action.id);
      if (idx < 0) return state;
      const next = idx + action.direction;
      if (next < 0 || next >= state.clips.length) return state;
      const clips = [...state.clips];
      const [item] = clips.splice(idx, 1);
      clips.splice(next, 0, item);
      return { ...state, clips };
    }
    case "SPLIT_AT_PLAYHEAD":
      return splitAtTimelineTime(state, state.playhead);
    case "SPLIT_AT_TIME":
      return splitAtTimelineTime(state, action.time);
        case "REPLACE_PROJECT":
      return {
        ...state,
        assets: action.assets,
        clips: action.clips,
        selectedClipId: null,
        sourceAssetId: null,
        activeMonitor: "program",
        playhead: 0,
        sourcePlayhead: 0,
        isPlaying: false,
        sourceIsPlaying: false,
        sourceMarks: { markIn: null, markOut: null },
      };
    default:
      return state;
  }
}

export function useEditor() {
  const [state, dispatch] = useReducer(reducer, {
    assets: [],
    clips: [],
    selectedClipId: null,
    sourceAssetId: null,
    activeMonitor: "program",
    playhead: 0,
    sourcePlayhead: 0,
    isPlaying: false,
    sourceIsPlaying: false,
    sourceMarks: { markIn: null, markOut: null },
  });

  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const playheadRef = useRef(state.playhead);
  const sourcePlayheadRef = useRef(state.sourcePlayhead);
  const clipsRef = useRef(state.clips);
  const durationRef = useRef(0);
  const activeMonitorRef = useRef(state.activeMonitor);
  const sourceAssetIdRef = useRef(state.sourceAssetId);
  const assetsRef = useRef(state.assets);

  const duration = useMemo(() => totalTimelineDuration(state.clips), [state.clips]);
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
    clipsRef.current = state.clips;
    durationRef.current = duration;
  }, [state.clips, duration]);

  const selectedClip = useMemo(
    () => state.clips.find((c) => c.id === state.selectedClipId) ?? null,
    [state.clips, state.selectedClipId],
  );
  const canEditClip = computeCanEditClip(state.activeMonitor, state.selectedClipId);

  const playheadContext = useMemo(() => {
    let offset = 0;
    for (const clip of state.clips) {
      const len = clipDuration(clip);
      if (state.playhead >= offset && state.playhead <= offset + len + 1e-6) {
        return {
          clip,
          timelineOffset: offset,
          localTime: state.playhead - offset,
          sourceTime: clip.trimIn + (state.playhead - offset),
        };
      }
      offset += len;
    }
    return null;
  }, [state.clips, state.playhead]);

  const tick = useCallback((now: number) => {
    if (lastTickRef.current == null) lastTickRef.current = now;
    const dt = (now - lastTickRef.current) / 1000;
    lastTickRef.current = now;

    if (activeMonitorRef.current === "source") {
      const asset = assetsRef.current.find((a) => a.id === sourceAssetIdRef.current);
      const previewDuration = asset?.duration ?? 0;
      const current = sourcePlayheadRef.current;
      const next = current + dt;
      if (next >= previewDuration) {
        sourcePlayheadRef.current = previewDuration;
        dispatch({ type: "SET_SOURCE_PLAYHEAD", time: previewDuration });
        dispatch({ type: "SET_SOURCE_PLAYING", playing: false });
        lastTickRef.current = null;
        rafRef.current = null;
        return;
      }
      sourcePlayheadRef.current = next;
      dispatch({ type: "SET_SOURCE_PLAYHEAD", time: next });
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    const clips = clipsRef.current;
    const timelineDuration = durationRef.current;
    const current = playheadRef.current;
    let next = current + dt;
    if (next >= timelineDuration) {
      playheadRef.current = timelineDuration;
      dispatch({ type: "SET_PLAYHEAD", time: timelineDuration });
      dispatch({ type: "SET_PLAYING", playing: false });
      lastTickRef.current = null;
      rafRef.current = null;
      return;
    }
    let offset = 0;
    for (const clip of clips) {
      const len = clipDuration(clip);
      const clipEnd = offset + len;
      if (current < clipEnd + 1e-6 && next > clipEnd - 1e-6) {
        next = clipEnd + 1e-4;
        break;
      }
      offset += len;
    }
    playheadRef.current = next;
    dispatch({ type: "SET_PLAYHEAD", time: next });
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const setPlaying = useCallback(
    (playing: boolean) => {
      dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "program" });
      dispatch({ type: "SET_PLAYING", playing });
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

  const setSourcePlaying = useCallback(
    (playing: boolean) => {
      dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "source" });
      dispatch({ type: "SET_SOURCE_PLAYING", playing });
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

  return {
    state,
    dispatch,
    duration,
    sourceAsset,
    sourceDuration,
    selectedClip,
    canEditClip,
    playheadContext,
    setPlaying,
    setSourcePlaying,
  };
}
