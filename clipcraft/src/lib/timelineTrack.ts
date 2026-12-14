import { clipDuration } from "./time";
import type { TimelineClip, TimelineGap, TimelineTrackItem } from "../types";

export function isTimelineGap(item: TimelineTrackItem): item is TimelineGap {
  return "kind" in item && item.kind === "gap";
}

export function isTimelineClip(item: TimelineTrackItem): item is TimelineClip {
  return !isTimelineGap(item);
}

export function trackItemDuration(item: TimelineTrackItem): number {
  if (isTimelineGap(item)) return Math.max(0, item.duration);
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