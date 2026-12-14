import { clampClipTrim } from "./trim";
import { isTimelineClip, trackItemDuration } from "./timelineTrack";
import type { TimelineTrackItem } from "../types";

const MIN_DUR = 0.1;

/** Extend the clip edge nearest the playhead to the playhead (B-1.10-02). */
export function extendClipToPlayhead(
  items: TimelineTrackItem[],
  clipId: string,
  playhead: number,
  sourceDurationSecs: number | undefined,
): TimelineTrackItem[] {
  let offset = 0;
  for (const item of items) {
    const len = trackItemDuration(item);
    if (!isTimelineClip(item)) {
      offset += len;
      continue;
    }
    if (item.id !== clipId) {
      offset += len;
      continue;
    }
    const timelineIn = offset;
    const timelineOut = offset + len;
    const distIn = Math.abs(playhead - timelineIn);
    const distOut = Math.abs(playhead - timelineOut);
    let patch;
    if (distIn <= distOut) {
      const newDur = timelineOut - playhead;
      if (newDur < MIN_DUR) return items;
      patch = { trimIn: item.trimOut - newDur };
    } else {
      const newDur = playhead - timelineIn;
      if (newDur < MIN_DUR) return items;
      patch = { trimOut: item.trimIn + newDur };
    }
    return items.map((c) =>
      c.id === clipId && isTimelineClip(c) ? clampClipTrim(c, patch, sourceDurationSecs) : c,
    );
  }
  return items;
}