import { withClipVideoDefaults } from "../clip-schema";
import { isTimelineClip, isTimelineGap, trackItemDuration } from "./timelineTrack";
import {
  normalizeSpeedPercent,
  timelineDurationForClip,
} from "./clipSpeed";
import { clampClipTrim } from "./trim";
import { canSplitAtTime, clipAtTimelineTime, clipDuration } from "./time";
import type { MediaAsset, SourceIoMarks, TimelineClip, TimelineTrackItem } from "../types";

const EPS = 1e-5;

export function sourceTrimFromMarks(
  marks: SourceIoMarks,
  assetDuration: number,
): { trimIn: number; trimOut: number } {
  const dur = Math.max(assetDuration, 0.1);
  let trimIn = marks.markIn ?? 0;
  let trimOut = marks.markOut ?? dur;
  if (marks.markIn != null && marks.markOut == null) trimOut = dur;
  else if (marks.markIn == null && marks.markOut != null) trimIn = 0;
  trimIn = Math.max(0, Math.min(trimIn, dur));
  trimOut = Math.max(trimIn + 0.05, Math.min(trimOut, dur));
  return { trimIn, trimOut };
}

export function timelineClipFromAsset(
  asset: MediaAsset,
  marks: SourceIoMarks,
  id: string,
): TimelineClip {
  const { trimIn, trimOut } = sourceTrimFromMarks(marks, asset.duration);
  return withClipVideoDefaults({
    id,
    assetId: asset.id,
    sourcePath: asset.path,
    label: asset.name,
    trimIn,
    trimOut,
  });
}

function splitClipAtLocalTime(clip: TimelineClip, localTime: number, newId: () => string) {
  const speed = normalizeSpeedPercent(clip.speedPercent);
  const splitPoint = clip.trimIn + localTime * (speed / 100);
  return {
    first: { ...clip, id: newId(), trimOut: splitPoint } as TimelineClip,
    second: { ...clip, id: newId(), trimIn: splitPoint } as TimelineClip,
  };
}

function splitClipsAtTime(items: TimelineTrackItem[], time: number, newId: () => string): TimelineTrackItem[] {
  if (!canSplitAtTime(items, time)) return items;
  const hit = clipAtTimelineTime(items, time);
  if (!hit || hit.localTime <= EPS || hit.localTime >= timelineDurationForClip(hit.clip) - EPS) {
    return items;
  }
  const { first, second } = splitClipAtLocalTime(hit.clip, hit.localTime, newId);
  return items.flatMap((c) => (c.id === hit.clip.id ? [first, second] : [c]));
}

function insertIndexAtTime(items: TimelineTrackItem[], time: number): number {
  let offset = 0;
  for (let i = 0; i < items.length; i++) {
    const len = trackItemDuration(items[i]);
    if (time < offset + len - EPS) return i + 1;
    if (Math.abs(time - (offset + len)) <= EPS) return i + 1;
    offset += len;
  }
  return items.length;
}

export function insertClipAtPlayhead(
  clips: TimelineTrackItem[],
  playhead: number,
  newClip: TimelineTrackItem,
  newId: () => string,
): TimelineTrackItem[] {
  if (isTimelineGap(newClip) || trackItemDuration(newClip) <= 0) return clips;
  const time = Math.max(0, playhead);
  const working = splitClipsAtTime(clips, time, newId);
  const idx = insertIndexAtTime(working, time);
  const next = [...working];
  next.splice(idx, 0, newClip);
  return next;
}

function itemTimelineSpan(items: TimelineTrackItem[]) {
  let offset = 0;
  return items.map((item) => {
    const len = trackItemDuration(item);
    const start = offset;
    offset += len;
    return { item, start, end: offset };
  });
}

export function overwriteClipAtPlayhead(
  clips: TimelineTrackItem[],
  playhead: number,
  newClip: TimelineClip,
  newId: () => string,
): TimelineTrackItem[] {
  const replaceDur = clipDuration(newClip);
  if (replaceDur <= 0) return clips;
  const startT = Math.max(0, playhead);
  const endT = startT + replaceDur;
  let working = splitClipsAtTime(clips, startT, newId);
  if (endT > startT + EPS) working = splitClipsAtTime(working, endT, newId);
  const kept: TimelineTrackItem[] = [];
  for (const { item, start, end } of itemTimelineSpan(working)) {
    if (end <= startT + EPS || start >= endT - EPS) {
      kept.push(item);
      continue;
    }
    if (!isTimelineClip(item)) {
      continue;
    }
    const clip = item;
    if (start < startT - EPS && end > endT + EPS) {
      const { first, second } = splitClipAtLocalTime(clip, startT - start, newId);
      kept.push(first, { ...second, id: newId(), trimIn: clip.trimIn + (endT - start) });
      continue;
    }
    if (start < startT - EPS && end > startT + EPS && end <= endT + EPS) {
      kept.push(splitClipAtLocalTime(clip, startT - start, newId).first);
      continue;
    }
    if (start >= startT - EPS && end > endT + EPS) {
      kept.push({ ...clip, id: newId(), trimIn: clip.trimIn + (endT - start) });
    }
  }
  const idx = insertIndexAtTime(kept, startT);
  const next = [...kept];
  next.splice(idx, 0, newClip);
  return next;
}

/**
 * Swap timeline clip media for `newClip` while keeping the same clip id (selection / links).
 * When `matchSlotDuration` is true, trim longer source to the previous timeline duration.
 */
export function replaceClipWithSource(
  clips: TimelineTrackItem[],
  targetClipId: string,
  newClip: TimelineClip,
  matchSlotDuration: boolean,
  sourceDurationSecs: number | undefined,
): TimelineTrackItem[] {
  const idx = clips.findIndex((c) => c.id === targetClipId);
  if (idx < 0 || !isTimelineClip(clips[idx])) return clips;
  const old = clips[idx];
  const slotDur = clipDuration(old);
  let clip: TimelineClip = { ...newClip, id: old.id };
  if (matchSlotDuration && slotDur > EPS) {
    const incoming = clipDuration(clip);
    if (incoming > slotDur + EPS) {
      clip = clampClipTrim(clip, { trimOut: clip.trimIn + slotDur }, sourceDurationSecs);
    }
  }
  const next = [...clips];
  next[idx] = clip;
  return next;
}

/** Replace the whole clip under the playhead; tail ripples via sequential layout (B-1.9-02). */
export function rippleOverwriteAtPlayhead(
  clips: TimelineTrackItem[],
  playhead: number,
  newClip: TimelineClip,
  sourceDurationSecs: number | undefined,
): TimelineTrackItem[] {
  const hit = clipAtTimelineTime(clips, playhead);
  if (!hit) return clips;
  return replaceClipWithSource(clips, hit.clip.id, newClip, false, sourceDurationSecs);
}