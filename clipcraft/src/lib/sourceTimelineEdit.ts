import { withClipVideoDefaults } from "../clip-schema";
import { canSplitAtTime, clipAtTimelineTime, clipDuration } from "./time";
import type { MediaAsset, SourceIoMarks, TimelineClip } from "../types";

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
  const splitPoint = clip.trimIn + localTime;
  return {
    first: { ...clip, id: newId(), trimOut: splitPoint } as TimelineClip,
    second: { ...clip, id: newId(), trimIn: splitPoint } as TimelineClip,
  };
}

function splitClipsAtTime(clips: TimelineClip[], time: number, newId: () => string): TimelineClip[] {
  if (!canSplitAtTime(clips, time)) return clips;
  const hit = clipAtTimelineTime(clips, time);
  if (!hit || hit.localTime <= EPS || hit.localTime >= clipDuration(hit.clip) - EPS) return clips;
  const { first, second } = splitClipAtLocalTime(hit.clip, hit.localTime, newId);
  return clips.flatMap((c) => (c.id === hit.clip.id ? [first, second] : [c]));
}

function insertIndexAtTime(clips: TimelineClip[], time: number): number {
  let offset = 0;
  for (let i = 0; i < clips.length; i++) {
    const len = clipDuration(clips[i]);
    if (time < offset + len - EPS) return i + 1;
    if (Math.abs(time - (offset + len)) <= EPS) return i + 1;
    offset += len;
  }
  return clips.length;
}

export function insertClipAtPlayhead(
  clips: TimelineClip[],
  playhead: number,
  newClip: TimelineClip,
  newId: () => string,
): TimelineClip[] {
  if (clipDuration(newClip) <= 0) return clips;
  const time = Math.max(0, playhead);
  const working = splitClipsAtTime(clips, time, newId);
  const idx = insertIndexAtTime(working, time);
  const next = [...working];
  next.splice(idx, 0, newClip);
  return next;
}

function clipTimelineSpan(clips: TimelineClip[]) {
  let offset = 0;
  return clips.map((clip) => {
    const len = clipDuration(clip);
    const start = offset;
    offset += len;
    return { clip, start, end: offset };
  });
}

export function overwriteClipAtPlayhead(
  clips: TimelineClip[],
  playhead: number,
  newClip: TimelineClip,
  newId: () => string,
): TimelineClip[] {
  const replaceDur = clipDuration(newClip);
  if (replaceDur <= 0) return clips;
  const startT = Math.max(0, playhead);
  const endT = startT + replaceDur;
  let working = splitClipsAtTime(clips, startT, newId);
  if (endT > startT + EPS) working = splitClipsAtTime(working, endT, newId);
  const kept: TimelineClip[] = [];
  for (const { clip, start, end } of clipTimelineSpan(working)) {
    if (end <= startT + EPS || start >= endT - EPS) {
      kept.push(clip);
      continue;
    }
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