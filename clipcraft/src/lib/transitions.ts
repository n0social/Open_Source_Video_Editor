/**
 * V1 cut transitions: sequence-level records between adjacent clips (not per-clip effects).
 * Timeline layout overlaps clip blocks by transition duration; export xfade uses the same overlap.
 */
import { timelineDurationForClip } from "./clipSpeed";
import { isTimelineClip, trackItemDuration } from "./timelineTrack";
import type { TimelineClip, TimelineTrackItem, TimelineTransition } from "../types";

export const DEFAULT_CROSS_DISSOLVE_FRAMES = 12;

export function transitionDurationSecs(transition: TimelineTransition, sequenceFps: number): number {
  const fps = Math.max(sequenceFps, 1e-6);
  return transition.durationFrames / fps;
}

export function framesFromSecs(secs: number, sequenceFps: number): number {
  const fps = Math.max(sequenceFps, 1e-6);
  return Math.max(1, Math.round(secs * fps));
}

export function findTransitionBetween(
  transitions: TimelineTransition[],
  leadingClipId: string,
  trailingClipId: string,
): TimelineTransition | undefined {
  return transitions.find(
    (t) => t.leadingClipId === leadingClipId && t.trailingClipId === trailingClipId,
  );
}

/** Adjacent V1 clips with no gap between (edit point). */
export function adjacentClipPairAt(
  items: TimelineTrackItem[],
  leadingClipId: string,
): { leading: TimelineClip; trailing: TimelineClip } | null {
  const idx = items.findIndex((c) => c.id === leadingClipId);
  if (idx < 0 || !isTimelineClip(items[idx])) return null;
  const next = items[idx + 1];
  if (!next || !isTimelineClip(next)) return null;
  return { leading: items[idx], trailing: next };
}

export function maxTransitionDurationSecs(leading: TimelineClip, trailing: TimelineClip): number {
  const max = Math.min(timelineDurationForClip(leading), timelineDurationForClip(trailing));
  return Math.max(0.05, max - 0.05);
}

export function clampTransitionFrames(
  frames: number,
  leading: TimelineClip,
  trailing: TimelineClip,
  sequenceFps: number,
): number {
  const maxSecs = maxTransitionDurationSecs(leading, trailing);
  const maxFrames = Math.max(1, Math.floor(maxSecs * sequenceFps));
  return Math.min(Math.max(1, Math.round(frames)), maxFrames);
}

export function transitionsTouchingClip(
  transitions: TimelineTransition[],
  clipId: string,
): TimelineTransition[] {
  return transitions.filter((t) => t.leadingClipId === clipId || t.trailingClipId === clipId);
}

export function stripTransitionsForClip(
  transitions: TimelineTransition[],
  clipId: string,
): TimelineTransition[] {
  return transitions.filter((t) => t.leadingClipId !== clipId && t.trailingClipId !== clipId);
}

export type TimelineLayoutBlock = {
  item: TimelineTrackItem;
  timelineOffset: number;
  len: number;
};

export type TimelineTransitionView = {
  transition: TimelineTransition;
  /** Timeline seconds — center of the dissolve on the edit point */
  centerTime: number;
  durationSecs: number;
};

export function buildV1TimelineLayout(
  items: TimelineTrackItem[],
  transitions: TimelineTransition[],
  sequenceFps: number,
): {
  blocks: TimelineLayoutBlock[];
  transitionViews: TimelineTransitionView[];
  totalDuration: number;
} {
  let cursor = 0;
  const blocks: TimelineLayoutBlock[] = [];
  const transitionViews: TimelineTransitionView[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const len = trackItemDuration(item);
    blocks.push({ item, timelineOffset: cursor, len });
    cursor += len;

    const next = items[i + 1];
    if (isTimelineClip(item) && next && isTimelineClip(next)) {
      const trans = findTransitionBetween(transitions, item.id, next.id);
      if (trans) {
        const durationSecs = transitionDurationSecs(trans, sequenceFps);
        const centerTime = cursor - durationSecs / 2;
        transitionViews.push({ transition: trans, centerTime, durationSecs });
        cursor -= durationSecs;
      }
    }
  }

  return { blocks, transitionViews, totalDuration: cursor };
}

/** Export: transitions whose clips are still adjacent in timeline order. */
export function exportableTransitions(
  items: TimelineTrackItem[],
  transitions: TimelineTransition[],
): TimelineTransition[] {
  const out: TimelineTransition[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!isTimelineClip(item)) continue;
    const next = items[i + 1];
    if (!next || !isTimelineClip(next)) continue;
    const t = findTransitionBetween(transitions, item.id, next.id);
    if (t) out.push(t);
  }
  return out;
}

export function pruneTransitionsToTimeline(
  items: TimelineTrackItem[],
  transitions: TimelineTransition[],
): TimelineTransition[] {
  return exportableTransitions(items, transitions);
}