import { clampClipTrim } from "./trim";
import { clipDuration } from "./time";
import { isTimelineClip, trackItemDuration } from "./timelineTrack";
import type { TimelineClip, TimelineTrackItem } from "../types";

const MIN_DUR = 0.1;

export type RollingCut = {
  leftIndex: number;
  rightIndex: number;
  cutTimeline: number;
  left: TimelineClip;
  right: TimelineClip;
};

/** Adjacent clip boundary at `time` (within tolerance). Skips gaps. */
export function findRollingCut(
  items: TimelineTrackItem[],
  time: number,
  toleranceSecs = 0.08,
): RollingCut | null {
  let offset = 0;
  for (let i = 0; i < items.length - 1; i += 1) {
    const item = items[i];
    const len = trackItemDuration(item);
    if (!isTimelineClip(item)) {
      offset += len;
      continue;
    }
    const cut = offset + len;
    if (Math.abs(time - cut) <= toleranceSecs) {
      const right = items[i + 1];
      if (isTimelineClip(right)) {
        return {
          leftIndex: i,
          rightIndex: i + 1,
          cutTimeline: cut,
          left: item,
          right,
        };
      }
    }
    offset += len;
  }
  return null;
}

function clampRollingDelta(
  left: TimelineClip,
  right: TimelineClip,
  delta: number,
  srcLeft?: number,
  srcRight?: number,
): number {
  const leftDur = clipDuration(left);
  const rightDur = clipDuration(right);
  let d = delta;
  d = Math.min(d, rightDur - MIN_DUR);
  d = Math.max(d, -(leftDur - MIN_DUR));
  if (srcLeft != null) d = Math.min(d, srcLeft - left.trimOut);
  if (srcRight != null) d = Math.max(d, -right.trimIn);
  return d;
}

/**
 * Move the cut between two clips by `delta` seconds (positive = cut moves right).
 * Total timeline length unchanged (B-1.10-01).
 */
export function applyRollingEdit(
  items: TimelineTrackItem[],
  leftIndex: number,
  rightIndex: number,
  delta: number,
  srcLeft?: number,
  srcRight?: number,
): TimelineTrackItem[] {
  const left = items[leftIndex];
  const right = items[rightIndex];
  if (!isTimelineClip(left) || !isTimelineClip(right)) return items;

  const d = clampRollingDelta(left, right, delta, srcLeft, srcRight);
  if (Math.abs(d) < 1e-6) return items;

  const nextLeft = clampClipTrim(left, { trimOut: left.trimOut + d }, srcLeft);
  const nextRight = clampClipTrim(right, { trimIn: right.trimIn + d }, srcRight);

  const out = [...items];
  out[leftIndex] = nextLeft;
  out[rightIndex] = nextRight;
  return out;
}