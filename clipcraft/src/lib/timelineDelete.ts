import { createTimelineGap, isTimelineClip, isTimelineGap, trackItemDuration } from "./timelineTrack";
import type { TimelineTrackItem } from "../types";

export function liftDeleteAt(items: TimelineTrackItem[], clipId: string, newId: () => string): TimelineTrackItem[] {
  const idx = items.findIndex((item) => item.id === clipId);
  if (idx < 0) return items;
  const item = items[idx];
  if (!isTimelineClip(item)) return items;
  const gap = createTimelineGap(trackItemDuration(item), newId());
  const next = [...items];
  next[idx] = gap;
  return next;
}

export function rippleDeleteAt(items: TimelineTrackItem[], id: string): TimelineTrackItem[] {
  return items.filter((item) => item.id !== id);
}

/** Remove every gap on the primary video track (B-1.5-04). */
export function rippleCloseAllGaps(items: TimelineTrackItem[]): TimelineTrackItem[] {
  return items.filter((item) => !isTimelineGap(item));
}