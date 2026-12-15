import { timelineClipToExportWire, type ExportClipWire } from "../clip-schema";
import { isA1Clip } from "./a1Track";
import { isTimelineClip, timelineClipsOnly, trackItemDuration } from "./timelineTrack";
import type { A1TrackItem, TimelineTrackItem } from "../types";

/** Extra A1 rows mixed onto export after V1 composite (detached / standalone). */
export interface ExportA1MixWire {
  timeline_start_secs: number;
  source_path: string;
  trim_in_secs: number;
  trim_out_secs: number;
  audio_gain_db: number;
  audio_muted: boolean;
}

/** Collapsed V1 offset (gaps excluded) — matches concat export time. */
function collapsedOffsetOnV1(items: TimelineTrackItem[], index: number): number {
  let collapsed = 0;
  for (let i = 0; i < index; i++) {
    const item = items[i];
    if (item && isTimelineClip(item)) {
      collapsed += trackItemDuration(item);
    }
  }
  return collapsed;
}

function collapsedOffsetOnA1(items: A1TrackItem[], index: number): number {
  let collapsed = 0;
  for (let i = 0; i < index; i++) {
    const item = items[i];
    if (item && isA1Clip(item)) {
      collapsed += trackItemDuration(item);
    }
  }
  return collapsed;
}

export function buildV1ExportClips(v1: TimelineTrackItem[]): ExportClipWire[] {
  return timelineClipsOnly(v1).map((clip) => {
    const wire = timelineClipToExportWire(clip);
    if (clip.audioLink === "detached") {
      const { a1_effects: _bedFx, ...trimmed } = wire;
      return { ...trimmed, audio_muted: true };
    }
    return wire;
  });
}

export function a1ClipsForExportMix(
  v1: TimelineTrackItem[],
  a1: A1TrackItem[],
): ExportA1MixWire[] {
  const mix: ExportA1MixWire[] = [];
  for (let i = 0; i < a1.length; i++) {
    const item = a1[i];
    if (!item || !isA1Clip(item)) continue;
    if (item.linkState === "linked") continue;
    const start =
      v1.length > 0 ? collapsedOffsetOnV1(v1, i) : collapsedOffsetOnA1(a1, i);
    mix.push({
      timeline_start_secs: start,
      source_path: item.sourcePath,
      trim_in_secs: item.trimIn,
      trim_out_secs: item.trimOut,
      audio_gain_db: item.audioGainDb ?? 0,
      audio_muted: item.audioMuted ?? false,
    });
  }
  return mix;
}

export function buildPrimaryExportClips(
  v1: TimelineTrackItem[],
  a1: A1TrackItem[],
): { clips: ExportClipWire[]; a1Mix: ExportA1MixWire[] } {
  const v1Clips = timelineClipsOnly(v1);
  if (v1Clips.length > 0) {
    return {
      clips: buildV1ExportClips(v1),
      a1Mix: a1ClipsForExportMix(v1, a1),
    };
  }
  const audioOnly = a1.filter(isA1Clip);
  if (audioOnly.length === 0) {
    return { clips: [], a1Mix: [] };
  }
  return {
    clips: audioOnly.map((clip) => timelineClipToExportWire(clip)),
    a1Mix: [],
  };
}

export function canExportTimeline(v1: TimelineTrackItem[], a1: A1TrackItem[]): boolean {
  return timelineClipsOnly(v1).length > 0 || a1.some(isA1Clip);
}