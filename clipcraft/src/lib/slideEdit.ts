import { clampClipTrim } from "./trim";
import { clipDuration } from "./time";
import { isTimelineClip } from "./timelineTrack";
import type { TimelineClip, TimelineTrackItem } from "../types";

const MIN_DUR = 0.1;

export type SlideNeighbors = {
  prevIndex: number;
  centerIndex: number;
  nextIndex: number;
  prev: TimelineClip;
  center: TimelineClip;
  next: TimelineClip;
};

/** Previous and next media clips for slide (gaps between are allowed) — B-1.12-01. */
export function findSlideNeighbors(
  items: TimelineTrackItem[],
  clipId: string,
): SlideNeighbors | null {
  const centerIndex = items.findIndex((it) => it.id === clipId);
  if (centerIndex < 0) return null;
  const center = items[centerIndex];
  if (!isTimelineClip(center)) return null;

  let prevIndex = -1;
  for (let i = centerIndex - 1; i >= 0; i -= 1) {
    if (isTimelineClip(items[i])) {
      prevIndex = i;
      break;
    }
  }
  let nextIndex = -1;
  for (let i = centerIndex + 1; i < items.length; i += 1) {
    if (isTimelineClip(items[i])) {
      nextIndex = i;
      break;
    }
  }
  if (prevIndex < 0 || nextIndex < 0) return null;

  return {
    prevIndex,
    centerIndex,
    nextIndex,
    prev: items[prevIndex] as TimelineClip,
    center,
    next: items[nextIndex] as TimelineClip,
  };
}

function clampSlideDelta(
  prev: TimelineClip,
  next: TimelineClip,
  delta: number,
  srcPrev?: number,
  srcNext?: number,
): number {
  const prevDur = clipDuration(prev);
  const nextDur = clipDuration(next);
  let d = delta;
  d = Math.min(d, nextDur - MIN_DUR);
  d = Math.max(d, -(prevDur - MIN_DUR));
  if (srcPrev != null) d = Math.min(d, srcPrev - prev.trimOut);
  if (srcNext != null) d = Math.max(d, -next.trimIn);
  return d;
}

/**
 * Move `center` on the timeline by `delta` without changing its duration.
 * Ripples trim on immediate neighbor clips (positive = center moves right).
 */
export function applySlideEdit(
  items: TimelineTrackItem[],
  prevIndex: number,
  nextIndex: number,
  prevTrimOut: number,
  nextTrimIn: number,
  delta: number,
  srcPrev?: number,
  srcNext?: number,
): TimelineTrackItem[] {
  const prev = items[prevIndex];
  const next = items[nextIndex];
  if (!isTimelineClip(prev) || !isTimelineClip(next)) return items;

  const basePrev = { ...prev, trimOut: prevTrimOut };
  const baseNext = { ...next, trimIn: nextTrimIn };
  const d = clampSlideDelta(basePrev, baseNext, delta, srcPrev, srcNext);
  if (Math.abs(d) < 1e-6) return items;

  const out = [...items];
  out[prevIndex] = clampClipTrim(basePrev, { trimOut: prevTrimOut + d }, srcPrev);
  out[nextIndex] = clampClipTrim(baseNext, { trimIn: nextTrimIn + d }, srcNext);
  return out;
}