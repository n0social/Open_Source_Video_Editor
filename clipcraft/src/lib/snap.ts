import { trackItemDuration } from "./timelineTrack";
import type { TimelineTrackItem } from "../types";

const DEFAULT_SNAP_THRESHOLD_PX = 8;

/** Timeline edge times (seconds) for clip in/out and playhead. */
export function collectSnapTargets(
  items: TimelineTrackItem[],
  playhead: number,
  _fps: number,
  options?: { excludeClipId?: string; includePlayhead?: boolean },
): number[] {
  const targets = new Set<number>();
  if (options?.includePlayhead !== false) {
    targets.add(playhead);
  }
  let offset = 0;
  for (const item of items) {
    const len = trackItemDuration(item);
    if (item.id !== options?.excludeClipId) {
      targets.add(offset);
      targets.add(offset + len);
    }
    offset += len;
  }
  return [...targets];
}

function snapToFrameGrid(time: number, fps: number, thresholdSec: number): number | null {
  if (fps <= 0) return null;
  const snapped = Math.round(time * fps) / fps;
  return Math.abs(snapped - time) <= thresholdSec ? snapped : null;
}

export function snapTimelineTime(
  time: number,
  pxPerSec: number,
  targets: number[],
  fps: number,
  thresholdPx: number = DEFAULT_SNAP_THRESHOLD_PX,
): { time: number; snapped: boolean } {
  if (pxPerSec <= 0) return { time, snapped: false };
  const thresholdSec = thresholdPx / pxPerSec;
  let best = time;
  let bestDist = thresholdSec;
  for (const target of targets) {
    const d = Math.abs(target - time);
    if (d < bestDist) {
      bestDist = d;
      best = target;
    }
  }
  const frameSnap = snapToFrameGrid(time, fps, thresholdSec);
  if (frameSnap != null) {
    const d = Math.abs(frameSnap - time);
    if (d < bestDist) {
      best = frameSnap;
    }
  }
  return { time: best, snapped: Math.abs(best - time) > 1e-9 };
}