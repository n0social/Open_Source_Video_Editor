import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { canEditClip as computeCanEditClip } from "../lib/editGate";
import { clampClipTrim } from "../lib/trim";
import { clipDuration, totalTimelineDuration } from "../lib/time";
import type { MediaAsset, TimelineClip } from "../types";

export type MonitorSource = "timeline" | "bin";

export type ProgramMonitorContext = {
  clip: TimelineClip;
  timelineOffset: number;
  localTime: number;
  sourceTime: number;
};

type State = {
  assets: MediaAsset[];
  clips: TimelineClip[];
  selectedClipId: string | null;
  selectedBinAssetId: string | null;
  monitorSource: MonitorSource;
  playhead: number;
  binPreviewTime: number;
  isPlaying: boolean;
};

type Action =
  | { type: "ADD_ASSET"; asset: MediaAsset }
  | { type: "ADD_CLIP"; clip: TimelineClip }
  | { type: "SELECT_CLIP"; id: string | null }
  | { type: "SELECT_BIN_ASSET"; id: string | null }
  | { type: "SET_PLAYHEAD"; time: number }
  | { type: "SET_BIN_PREVIEW_TIME"; time: number }
  | { type: "SET_PLAYING"; playing: boolean }
  | { type: "UPDATE_CLIP"; id: string; patch: Partial<TimelineClip> }
  | { type: "DELETE_CLIP"; id: string }
  | { type: "MOVE_CLIP"; id: string; direction: -1 | 1 }
  | { type: "SPLIT_AT_PLAYHEAD" }
  | { type: "SPLIT_AT_TIME"; time: number };

function newId(): string {
  return crypto.randomUUID();
}

function binPreviewDuration(state: State): number {
  if (!state.selectedBinAssetId) return 0;
  const asset = state.assets.find((a) => a.id === state.selectedBinAssetId);
  return asset?.duration ?? 0;
}

function focusTimeline(state: State, patch: Partial<State> = {}): State {
  return {
    ...state,
    ...patch,
    monitorSource: "timeline",
    selectedBinAssetId: null,
  };
}

function focusBin(state: State, assetId: string | null): State {
  if (!assetId) {
    return {
      ...state,
      selectedBinAssetId: null,
      binPreviewTime: 0,
      isPlaying: false,
    };
  }
  const asset = state.assets.find((a) => a.id === assetId);
  const duration = asset?.duration ?? 0;
  return {
    ...state,
    monitorSource: "bin",
    selectedBinAssetId: assetId,
    selectedClipId: null,
    binPreviewTime: Math.max(0, Math.min(state.binPreviewTime, duration)),
    isPlaying: false,
  };
}

function syntheticClipFromAsset(asset: MediaAsset): TimelineClip {
  return {
    id: `bin-preview-${asset.id}`,
    assetId: asset.id,
    sourcePath: asset.path,
    label: asset.name,
    trimIn: 0,
    trimOut: Math.max(asset.duration, 0.1),
  };
}

function splitAtTimelineTime(state: State, time: number): State {
  if (!computeCanEditClip(state.monitorSource, state.selectedClipId)) return state;
  const { clips } = state;
  let offset = 0;
  for (const clip of clips) {
    const len = clipDuration(clip);
    if (time > offset && time < offset + len) {
      const local = time - offset;
      const splitPoint = clip.trimIn + local;
      const first: TimelineClip = {
        ...clip,
        id: newId(),
        trimOut: splitPoint,
      };
      const second: TimelineClip = {
        ...clip,
        id: newId(),
        trimIn: splitPoint,
      };
      const rebuilt = clips.flatMap((c) => (c.id === clip.id ? [first, second] : [c]));
      return focusTimeline({
        ...state,
        clips: rebuilt,
        selectedClipId: second.id,
        playhead: time,
      });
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
      return focusTimeline({
        ...state,
        clips: [...state.clips, action.clip],
        selectedClipId: action.clip.id,
      });
    case "SELECT_CLIP":
      if (action.id == null) {
        return focusTimeline(state, { selectedClipId: null });
      }
      return focusTimeline(state, { selectedClipId: action.id });
    case "SELECT_BIN_ASSET":
      return focusBin(state, action.id);
    case "SET_PLAYHEAD":
      return {
        ...state,
        playhead: Math.max(0, Math.min(action.time, totalTimelineDuration(state.clips))),
      };
    case "SET_BIN_PREVIEW_TIME": {
      const max = binPreviewDuration(state);
      return {
        ...state,
        binPreviewTime: Math.max(0, Math.min(action.time, max)),
      };
    }
    case "SET_PLAYING":
      return { ...state, isPlaying: action.playing };
    case "UPDATE_CLIP": {
      if (!computeCanEditClip(state.monitorSource, state.selectedClipId)) return state;
      const clips = state.clips.map((c) => {
        if (c.id !== action.id) return c;
        const asset = state.assets.find((a) => a.id === c.assetId);
        return clampClipTrim(c, action.patch, asset?.duration);
      });
      return {
        ...state,
        clips,
        playhead: Math.min(state.playhead, totalTimelineDuration(clips)),
      };
    }
    case "DELETE_CLIP": {
      if (!computeCanEditClip(state.monitorSource, state.selectedClipId)) return state;
      const clips = state.clips.filter((c) => c.id !== action.id);
      return {
        ...state,
        clips,
        selectedClipId:
          state.selectedClipId === action.id ? null : state.selectedClipId,
        playhead: Math.min(state.playhead, totalTimelineDuration(clips)),
      };
    }
    case "MOVE_CLIP": {
      if (!computeCanEditClip(state.monitorSource, state.selectedClipId)) return state;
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
    default:
      return state;
  }
}

export function useEditor() {
  const [state, dispatch] = useReducer(reducer, {
    assets: [],
    clips: [],
    selectedClipId: null,
    selectedBinAssetId: null,
    monitorSource: "timeline",
    playhead: 0,
    binPreviewTime: 0,
    isPlaying: false,
  });

  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const playheadRef = useRef(state.playhead);
  const binPreviewTimeRef = useRef(state.binPreviewTime);
  const clipsRef = useRef(state.clips);
  const durationRef = useRef(0);
  const monitorSourceRef = useRef(state.monitorSource);
  const selectedBinAssetIdRef = useRef(state.selectedBinAssetId);
  const assetsRef = useRef(state.assets);

  const duration = useMemo(
    () => totalTimelineDuration(state.clips),
    [state.clips],
  );

  useEffect(() => {
    playheadRef.current = state.playhead;
    binPreviewTimeRef.current = state.binPreviewTime;
    monitorSourceRef.current = state.monitorSource;
    selectedBinAssetIdRef.current = state.selectedBinAssetId;
    assetsRef.current = state.assets;
  }, [
    state.playhead,
    state.binPreviewTime,
    state.monitorSource,
    state.selectedBinAssetId,
    state.assets,
  ]);

  useEffect(() => {
    clipsRef.current = state.clips;
    durationRef.current = duration;
  }, [state.clips, duration]);

  const selectedClip = useMemo(
    () => state.clips.find((c) => c.id === state.selectedClipId) ?? null,
    [state.clips, state.selectedClipId],
  );

  const selectedBinAsset = useMemo(
    () => state.assets.find((a) => a.id === state.selectedBinAssetId) ?? null,
    [state.assets, state.selectedBinAssetId],
  );

  const canEditClip = computeCanEditClip(state.monitorSource, state.selectedClipId);

  const playheadContext = useMemo((): ProgramMonitorContext | null => {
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

  const monitorContext = useMemo((): ProgramMonitorContext | null => {
    if (state.monitorSource === "bin" && selectedBinAsset) {
      const clip = syntheticClipFromAsset(selectedBinAsset);
      return {
        clip,
        timelineOffset: 0,
        localTime: state.binPreviewTime,
        sourceTime: state.binPreviewTime,
      };
    }
    return playheadContext;
  }, [playheadContext, selectedBinAsset, state.binPreviewTime, state.monitorSource]);

  const monitorDuration =
    state.monitorSource === "bin" && selectedBinAsset
      ? Math.max(selectedBinAsset.duration, 0)
      : duration;

  const monitorPlayhead =
    state.monitorSource === "bin" ? state.binPreviewTime : state.playhead;

  const tick = useCallback((now: number) => {
    if (lastTickRef.current == null) lastTickRef.current = now;
    const dt = (now - lastTickRef.current) / 1000;
    lastTickRef.current = now;

    if (monitorSourceRef.current === "bin") {
      const asset = assetsRef.current.find(
        (a) => a.id === selectedBinAssetIdRef.current,
      );
      const previewDuration = asset?.duration ?? 0;
      const current = binPreviewTimeRef.current;
      let next = current + dt;
      if (next >= previewDuration) {
        binPreviewTimeRef.current = previewDuration;
        dispatch({ type: "SET_BIN_PREVIEW_TIME", time: previewDuration });
        dispatch({ type: "SET_PLAYING", playing: false });
        lastTickRef.current = null;
        rafRef.current = null;
        return;
      }
      binPreviewTimeRef.current = next;
      dispatch({ type: "SET_BIN_PREVIEW_TIME", time: next });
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

  return {
    state,
    dispatch,
    duration,
    monitorDuration,
    monitorPlayhead,
    selectedClip,
    selectedBinAsset,
    canEditClip,
    playheadContext,
    monitorContext,
    setPlaying,
  };
}