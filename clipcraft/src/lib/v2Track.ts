import { buildV1TimelineLayout } from "./transitions";
import { isTimelineClip, trackItemDuration } from "./timelineTrack";
import { clipAtTimelineTime, clipDuration } from "./time";
import type { TimelineClip, TimelineTrackItem, TimelineTransition } from "../types";

/** Independent V2 layout (no transitions on V2 in V1.16). */
export function buildV2TimelineLayout(items: TimelineTrackItem[]) {
  let offset = 0;
  const blocks: Array<{
    item: TimelineTrackItem;
    left: number;
    w: number;
    timelineOffset: number;
    len: number;
  }> = [];
  for (const item of items) {
    const len = trackItemDuration(item);
    blocks.push({ item, left: offset, w: len, timelineOffset: offset, len });
    offset += len;
  }
  return { blocks, totalDuration: offset };
}

export function clipAtV2TimelineTime(
  items: TimelineTrackItem[],
  time: number,
): { clip: TimelineClip; timelineOffset: number; localTime: number } | null {
  const { blocks } = buildV2TimelineLayout(items);
  for (const { item, timelineOffset, len } of blocks) {
    if (isTimelineClip(item) && time >= timelineOffset && time <= timelineOffset + len + 1e-6) {
      return { clip: item, timelineOffset, localTime: time - timelineOffset };
    }
  }
  return null;
}

export function totalV2Duration(items: TimelineTrackItem[]): number {
  return buildV2TimelineLayout(items).totalDuration;
}

export function timelineMaxDuration(
  v1: TimelineTrackItem[],
  v2: TimelineTrackItem[],
  transitions: TimelineTransition[],
  sequenceFps: number,
): number {
  return Math.max(
    buildV1TimelineLayout(v1, transitions, sequenceFps).totalDuration,
    totalV2Duration(v2),
  );
}

export function findClipTrack(
  clipId: string,
  v1: TimelineTrackItem[],
  v2: TimelineTrackItem[],
): "v1" | "v2" | null {
  if (v1.some((c) => c.id === clipId)) return "v1";
  if (v2.some((c) => c.id === clipId)) return "v2";
  return null;
}

export function findTimelineClipById(
  clipId: string,
  v1: TimelineTrackItem[],
  v2: TimelineTrackItem[],
): TimelineClip | null {
  for (const track of [v2, v1]) {
    const hit = track.find((c) => c.id === clipId);
    if (hit && isTimelineClip(hit)) return hit;
  }
  return null;
}

export function v2ClipTimelineOffset(clips: TimelineTrackItem[], clipId: string): number | null {
  const { blocks } = buildV2TimelineLayout(clips);
  const row = blocks.find((b) => b.item.id === clipId);
  return row?.timelineOffset ?? null;
}

export function exportOverlaySegments(
  v2Clips: TimelineTrackItem[],
): Array<{ clip: TimelineClip; timelineStart: number; duration: number }> {
  const { blocks } = buildV2TimelineLayout(v2Clips);
  return blocks
    .filter((b) => isTimelineClip(b.item))
    .map((b) => ({
      clip: b.item as TimelineClip,
      timelineStart: b.timelineOffset,
      duration: clipDuration(b.item as TimelineClip),
    }));
}

/** Program monitor: V1 under V2 at playhead (gaps skipped). */
export function programStackAtTime(
  v1: TimelineTrackItem[],
  v2: TimelineTrackItem[],
  time: number,
  transitions: TimelineTransition[],
  sequenceFps: number,
  v1Visible: boolean,
  v2Visible: boolean,
): {
  v1: { clip: TimelineClip; timelineOffset: number; sourceTime: number } | null;
  v2: { clip: TimelineClip; timelineOffset: number; sourceTime: number } | null;
} {
  const v1Hit = v1Visible
    ? clipAtTimelineTime(v1, time, transitions, sequenceFps)
    : null;
  const v2Hit = v2Visible ? clipAtV2TimelineTime(v2, time) : null;
  return {
    v1: v1Hit
      ? {
          clip: v1Hit.clip,
          timelineOffset: v1Hit.timelineOffset,
          sourceTime: v1Hit.clip.trimIn + v1Hit.localTime,
        }
      : null,
    v2: v2Hit
      ? {
          clip: v2Hit.clip,
          timelineOffset: v2Hit.timelineOffset,
          sourceTime: v2Hit.clip.trimIn + v2Hit.localTime,
        }
      : null,
  };
}