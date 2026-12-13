import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type { MediaAsset, TimelineClip } from "../types";
import { clampClipTrim } from "../lib/trim";
import { clipDuration, totalTimelineDuration } from "../lib/time";

type State = {
  assets: MediaAsset[];
  clips: TimelineClip[];
  selectedClipId: string | null;
  playhead: number;
  isPlaying: boolean;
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
  | { type: "SPLIT_AT_TIME"; time: number };

function newId(): string {
  return crypto.randomUUID();
}

function splitAtTimelineTime(state: State, time: number): State {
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
      return {
        ...state,
        clips: rebuilt,
        selectedClipId: second.id,
        playhead: time,
      };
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
      return {
        ...state,
        clips: [...state.clips, action.clip],
        selectedClipId: action.clip.id,
      };
    case "SELECT_CLIP":
      return { ...state, selectedClipId: action.id };
    case "SET_PLAYHEAD":
      return {
        ...state,
        playhead: Math.max(0, Math.min(action.time, totalTimelineDuration(state.clips))),
      };
    case "SET_PLAYING":
      return { ...state, isPlaying: action.playing };
    case "UPDATE_CLIP": {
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
    playhead: 0,
    isPlaying: false,
  });

  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const playheadRef = useRef(state.playhead);
  const clipsRef = useRef(state.clips);
  const durationRef = useRef(0);

  const duration = useMemo(
    () => totalTimelineDuration(state.clips),
    [state.clips],
  );

  useEffect(() => {
    playheadRef.current = state.playhead;
  }, [state.playhead]);

  useEffect(() => {
    clipsRef.current = state.clips;
    durationRef.current = duration;
  }, [state.clips, duration]);

  const selectedClip = useMemo(
    () => state.clips.find((c) => c.id === state.selectedClipId) ?? null,
    [state.clips, state.selectedClipId],
  );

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
    selectedClip,
    playheadContext,
    setPlaying,
  };
}