import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { canEditClip as computeCanEditClip } from "../lib/editGate";
import {
  insertClipAtPlayhead,
  overwriteClipAtPlayhead,
  timelineClipFromAsset,
} from "../lib/sourceTimelineEdit";
import { clampClipTrim } from "../lib/trim";
import { SHUTTLE_SPEED_STEPS } from "../lib/shortcuts";
import { clipDuration, totalTimelineDuration } from "../lib/time";
import type { ActiveMonitor, MediaAsset, SourceIoMarks, TimelineClip } from "../types";

type ShuttleTap = { direction: -1 | 1; stepIndex: number };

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
  /** Signed playback rate when program is playing (shuttle / space). */
  programPlaybackRate: number;
  sourcePlaybackRate: number;
  sourceMarks: SourceIoMarks;
};

type Action =
  | { type: "ADD_ASSET"; asset: MediaAsset }
  | { type: "ADD_CLIP"; clip: TimelineClip }
  | { type: "SELECT_CLIP"; id: string | null }
  | { type: "SET_PLAYHEAD"; time: number }
  | { type: "SET_PLAYING"; playing: boolean; rate?: number }
  | { type: "UPDATE_CLIP"; id: string; patch: Partial<TimelineClip> }
  | { type: "DELETE_CLIP"; id: string }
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
        programPlaybackRate: 1,
        sourcePlaybackRate: 1,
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
    programPlaybackRate: 1,
    sourcePlaybackRate: 1,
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
  const programRateRef = useRef(state.programPlaybackRate);
  const sourceRateRef = useRef(state.sourcePlaybackRate);
  const programShuttleTapRef = useRef<ShuttleTap>({ direction: 1, stepIndex: 0 });
  const sourceShuttleTapRef = useRef<ShuttleTap>({ direction: 1, stepIndex: 0 });
  const programClipActiveRef = useRef(false);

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
    programRateRef.current = state.programPlaybackRate;
    sourceRateRef.current = state.sourcePlaybackRate;
  }, [state.programPlaybackRate, state.sourcePlaybackRate]);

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

  useEffect(() => {
    programClipActiveRef.current = playheadContext != null;
  }, [playheadContext]);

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
      const len = clipDuration(clip);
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
    shuttleProgram,
    shuttleSource,
    stepPlayheadFrames,
    stepSourceFrames,
  };
}
