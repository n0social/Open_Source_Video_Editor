import {
  createTimelineGap,
  isTextClip,
  isTimelineClip,
  isTimelineGap,
  trackItemDuration,
} from "./timelineTrack";
import { effectiveAudioTrim } from "./splitAvTrim";
import { timelineDurationForClip } from "./clipSpeed";
import type {
  A1TimelineClip,
  A1TrackItem,
  ClipAudioLink,
  MediaAsset,
  TimelineClip,
  TimelineTrackItem,
} from "../types";

export function isA1Clip(item: A1TrackItem): item is A1TimelineClip {
  return !isTimelineGap(item);
}

export function defaultAudioLink(asset: MediaAsset | undefined): ClipAudioLink {
  if (!asset?.hasAudio) return "off";
  return asset.hasVideo ? "linked" : "off";
}

export function linkedA1ClipId(videoClipId: string): string {
  return `a1-${videoClipId}`;
}

export function withDefaultAudioLink(clip: TimelineClip, asset: MediaAsset | undefined): TimelineClip {
  if (clip.audioLink) return clip;
  return { ...clip, audioLink: defaultAudioLink(asset) };
}

function mirrorClipOnA1(
  video: TimelineClip,
  asset: MediaAsset | undefined,
  prev: A1TrackItem | undefined,
  newId: () => string,
): A1TrackItem {
  const link = video.audioLink ?? defaultAudioLink(asset);
  if (link === "off" || !asset?.hasAudio) {
    const dur = timelineDurationForClip(video);
    return createTimelineGap(
      dur,
      prev && isTimelineGap(prev) ? prev.id : newId(),
    );
  }
  if (link === "detached" && prev && isA1Clip(prev)) {
    return { ...prev };
  }
  const id =
    prev && isA1Clip(prev)
      ? prev.id
      : link === "linked"
        ? linkedA1ClipId(video.id)
        : newId();
  const audioTrim = effectiveAudioTrim(video);
  return {
    id,
    assetId: video.assetId,
    sourcePath: video.sourcePath,
    label: video.label,
    trimIn: audioTrim.trimIn,
    trimOut: audioTrim.trimOut,
    linkedVideoClipId: video.id,
    linkState: link === "detached" ? "detached" : "linked",
    audioGainDb: video.audioGainDb,
    audioMuted: video.audioMuted,
  };
}

/** Rebuild A1 rows to match V1 structure while preserving detached A1 copies at each index. */
export function mirrorA1ToV1(
  v1: TimelineTrackItem[],
  prevA1: A1TrackItem[],
  assets: MediaAsset[],
  newId: () => string,
): A1TrackItem[] {
  const byAsset = new Map(assets.map((a) => [a.id, a]));
  return v1.map((item, index) => {
    const prev = prevA1[index];
    if (isTimelineGap(item)) {
      return createTimelineGap(
        item.duration,
        prev && isTimelineGap(prev) ? prev.id : newId(),
      );
    }
    if (isTextClip(item) || !isTimelineClip(item)) {
      return createTimelineGap(
        trackItemDuration(item),
        prev && isTimelineGap(prev) ? prev.id : newId(),
      );
    }
    return mirrorClipOnA1(item, byAsset.get(item.assetId), prev, newId);
  });
}

/** Append standalone audio-only clip on A1 (not tied to V1). */
export function a1ClipFromAsset(asset: MediaAsset, marks: { trimIn: number; trimOut: number }, id: string): A1TimelineClip {
  return {
    id,
    assetId: asset.id,
    sourcePath: asset.path,
    label: asset.name,
    trimIn: marks.trimIn,
    trimOut: marks.trimOut,
    linkState: "standalone",
  };
}

export function syncLinkedA1Trim(
  a1: A1TrackItem[],
  v1: TimelineTrackItem[],
  videoId: string,
  patch: Partial<TimelineClip>,
): A1TrackItem[] {
  const vIndex = v1.findIndex((c) => c.id === videoId);
  if (vIndex < 0) return a1;
  const vItem = v1[vIndex];
  if (!isTimelineClip(vItem) || vItem.audioLink === "detached") return a1;
  const aItem = a1[vIndex];
  if (!aItem || !isA1Clip(aItem) || aItem.linkState !== "linked") return a1;
  const mergedVideo = { ...vItem, ...patch };
  const audioTrim = effectiveAudioTrim(mergedVideo);
  const next = [...a1];
  next[vIndex] = {
    ...aItem,
    trimIn: audioTrim.trimIn,
    trimOut: audioTrim.trimOut,
    audioGainDb: patch.audioGainDb ?? aItem.audioGainDb,
    audioMuted: patch.audioMuted ?? aItem.audioMuted,
  };
  return next;
}

export function syncLinkedA1AudioMix(
  a1: A1TrackItem[],
  v1: TimelineTrackItem[],
  videoId: string,
  patch: Partial<TimelineClip>,
): A1TrackItem[] {
  if (patch.audioGainDb === undefined && patch.audioMuted === undefined) return a1;
  const vIndex = v1.findIndex((c) => c.id === videoId);
  if (vIndex < 0) return a1;
  const vItem = v1[vIndex];
  if (!isTimelineClip(vItem) || vItem.audioLink === "detached") return a1;
  const aItem = a1[vIndex];
  if (!aItem || !isA1Clip(aItem) || aItem.linkState !== "linked") return a1;
  const next = [...a1];
  next[vIndex] = {
    ...aItem,
    ...(patch.audioGainDb !== undefined ? { audioGainDb: patch.audioGainDb } : {}),
    ...(patch.audioMuted !== undefined ? { audioMuted: patch.audioMuted } : {}),
  };
  return next;
}

export function totalA1Duration(items: A1TrackItem[]): number {
  return items.reduce((sum, item) => sum + trackItemDuration(item), 0);
}

export function detachAudioForClip(
  v1: TimelineTrackItem[],
  a1: A1TrackItem[],
  videoId: string,
): { v1: TimelineTrackItem[]; a1: A1TrackItem[] } {
  const vIndex = v1.findIndex((c) => c.id === videoId);
  if (vIndex < 0) return { v1, a1 };
  const vItem = v1[vIndex];
  if (!isTimelineClip(vItem)) return { v1, a1 };
  const nextV1 = [...v1];
  nextV1[vIndex] = { ...vItem, audioLink: "detached" };
  const aItem = a1[vIndex];
  const nextA1 = [...a1];
  if (aItem && isA1Clip(aItem)) {
    nextA1[vIndex] = {
      ...aItem,
      linkState: "detached",
      ...(aItem.a1Effects?.length
        ? {}
        : vItem.a1Effects?.length
          ? { a1Effects: vItem.a1Effects, a1EffectsSchema: vItem.a1EffectsSchema }
          : {}),
    };
  }
  return { v1: nextV1, a1: nextA1 };
}