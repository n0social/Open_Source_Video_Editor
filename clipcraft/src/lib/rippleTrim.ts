import { createTimelineGap, isTimelineClip, isTimelineGap } from "./timelineTrack";
import { clampClipTrim } from "./trim";
import type { TimelineClip, TimelineTrackItem } from "../types";

function leadingGapDuration(items: TimelineTrackItem[], clipIndex: number): number {
  let total = 0;
  for (let i = clipIndex - 1; i >= 0; i -= 1) {
    const item = items[i];
    if (!isTimelineGap(item)) break;
    total += item.duration;
  }
  return total;
}

/** Insert or grow/shrink gaps immediately before `clipIndex` by `gapDelta` seconds. */
function adjustLeadingGap(
  items: TimelineTrackItem[],
  clipIndex: number,
  gapDelta: number,
  newId: () => string,
): TimelineTrackItem[] {
  if (Math.abs(gapDelta) < 1e-6) return items;
  const next = [...items];
  if (gapDelta > 0) {
    const prev = clipIndex > 0 ? next[clipIndex - 1] : undefined;
    if (prev && isTimelineGap(prev)) {
      next[clipIndex - 1] = createTimelineGap(prev.duration + gapDelta, prev.id);
    } else {
      next.splice(clipIndex, 0, createTimelineGap(gapDelta, newId()));
    }
    return next;
  }

  let toRemove = -gapDelta;
  let idx = clipIndex - 1;
  while (toRemove > 1e-6 && idx >= 0) {
    const item = next[idx];
    if (!isTimelineGap(item)) break;
    if (item.duration <= toRemove + 1e-6) {
      toRemove -= item.duration;
      next.splice(idx, 1);
      clipIndex -= 1;
      idx -= 1;
    } else {
      next[idx] = createTimelineGap(item.duration - toRemove, item.id);
      toRemove = 0;
    }
  }
  return next;
}

/**
 * Ripple-trim: keep the clip's timeline out-point fixed while changing trim in
 * (B-1.6-01). Earlier clips and gaps before any leading gap are unchanged.
 */
export function applyRippleTrimIn(
  items: TimelineTrackItem[],
  clipId: string,
  requestedTrimIn: number,
  sourceDurationSecs: number | undefined,
  newId: () => string,
): TimelineTrackItem[] {
  const clipIndex = items.findIndex((it) => it.id === clipId);
  if (clipIndex < 0) return items;
  const raw = items[clipIndex];
  if (!isTimelineClip(raw)) return items;

  const oldTrimIn = raw.trimIn;

  let trimmed = clampClipTrim(raw, { trimIn: requestedTrimIn }, sourceDurationSecs);
  let newTrimIn = trimmed.trimIn;

  const maxHeadExtend = leadingGapDuration(items, clipIndex);
  const minTrimIn = oldTrimIn - maxHeadExtend;
  if (newTrimIn < minTrimIn) {
    trimmed = clampClipTrim(raw, { trimIn: minTrimIn }, sourceDurationSecs);
    newTrimIn = trimmed.trimIn;
  }

  const gapDelta = newTrimIn - oldTrimIn;
  let next = [...items];
  next[clipIndex] = trimmed;
  next = adjustLeadingGap(next, clipIndex, gapDelta, newId);

  return next;
}

/** Standard duration change: tail clips ripple via sequential layout (B-1.6-03). */
export function applyRippleTrimOut(
  items: TimelineTrackItem[],
  clipId: string,
  patch: Partial<TimelineClip>,
  sourceDurationSecs: number | undefined,
): TimelineTrackItem[] {
  return items.map((item) => {
    if (item.id !== clipId || !isTimelineClip(item)) return item;
    return clampClipTrim(item, patch, sourceDurationSecs);
  });
}