import { timelineDurationForClip } from "./clipSpeed";
import { clipDuration } from "./time";
import type { TextTimelineClip, TimelineClip, TimelineGap, TimelineTrackItem } from "../types";

export function isTimelineGap(item: TimelineTrackItem): item is TimelineGap {
  return "kind" in item && item.kind === "gap";
}

export function isTextClip(item: TimelineTrackItem): item is TextTimelineClip {
  return "kind" in item && item.kind === "text";
}

export function isTimelineClip(item: TimelineTrackItem): item is TimelineClip {
  return !isTimelineGap(item) && !isTextClip(item);
}

export function trackItemDuration(item: TimelineTrackItem): number {
  if (isTimelineGap(item)) return Math.max(0, item.duration);
  if (isTimelineClip(item)) return timelineDurationForClip(item);
  return clipDuration(item);
}

export function createTimelineGap(duration: number, id: string = crypto.randomUUID()): TimelineGap {
  return { id, kind: "gap", duration: Math.max(0, duration) };
}

export function timelineClipsOnly(items: TimelineTrackItem[]): TimelineClip[] {
  return items.filter(isTimelineClip);
}

export function removeAllGaps(items: TimelineTrackItem[]): TimelineTrackItem[] {
  return items.filter(isTimelineClip);
}

export function findTrackItem(
  items: TimelineTrackItem[],
  id: string,
): TimelineTrackItem | undefined {
  return items.find((item) => item.id === id);
}