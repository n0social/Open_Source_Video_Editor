export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const f = Math.floor((seconds % 1) * 100);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}.${f.toString().padStart(2, "0")}`;
}

import { timelineDurationForClip } from "./clipSpeed";
import { buildV1TimelineLayout } from "./transitions";
import { isTimelineClip, trackItemDuration } from "./timelineTrack";
import type { TimelineClip, TimelineTrackItem, TimelineTransition } from "../types";

export function clipDuration(clip: { trimIn: number; trimOut: number }): number {
  return Math.max(0, clip.trimOut - clip.trimIn);
}

export function totalTimelineDuration(
  items: TimelineTrackItem[] | { trimIn: number; trimOut: number }[],
  transitions: TimelineTransition[] = [],
  sequenceFps = 30,
): number {
  if (items.length === 0) return 0;
  const first = items[0];
  if ("trimIn" in first && !("kind" in first)) {
    return (items as { trimIn: number; trimOut: number }[]).reduce((sum, c) => sum + clipDuration(c), 0);
  }
  if (transitions.length === 0) {
    return (items as TimelineTrackItem[]).reduce((sum, item) => sum + trackItemDuration(item), 0);
  }
  return buildV1TimelineLayout(items as TimelineTrackItem[], transitions, sequenceFps).totalDuration;
}

/** Clip spanning a timeline time (seconds), with lane offset and local time. Gaps are skipped. */
export function clipAtTimelineTime(
  items: TimelineTrackItem[],
  time: number,
  transitions: TimelineTransition[] = [],
  sequenceFps = 30,
): { clip: TimelineClip; timelineOffset: number; localTime: number } | null {
  const { blocks } = buildV1TimelineLayout(items, transitions, sequenceFps);
  for (const { item, timelineOffset, len } of blocks) {
    if (isTimelineClip(item) && time >= timelineOffset && time <= timelineOffset + len + 1e-6) {
      return { clip: item, timelineOffset, localTime: time - timelineOffset };
    }
  }
  return null;
}

export function canSplitAtTime(
  items: TimelineTrackItem[],
  time: number,
  transitions: TimelineTransition[] = [],
  sequenceFps = 30,
): boolean {
  const hit = clipAtTimelineTime(items, time, transitions, sequenceFps);
  if (!hit) return false;
  const len = timelineDurationForClip(hit.clip);
  return hit.localTime > 0.05 && hit.localTime < len - 0.05;
}