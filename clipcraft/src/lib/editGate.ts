import type { ActiveMonitor } from "../types";

/**
 * Destructive clip edits (trim, inspector color/transform, effects) require program focus
 * and a selected timeline clip. Playback / scrub on program or source monitors is not gated.
 */
export function canEditClip(
  activeMonitor: ActiveMonitor,
  selectedClipId: string | null,
): boolean {
  return activeMonitor === "program" && selectedClipId != null;
}

/** Delete / gap-close require program monitor and a selected timeline item. */
export function canEditTimelineSelection(
  activeMonitor: ActiveMonitor,
  selectedItemId: string | null,
): boolean {
  return activeMonitor === "program" && selectedItemId != null;
}

/** Transition add/resize requires program monitor focus (V1.14). */
export function canEditTransitions(
  activeMonitor: ActiveMonitor,
  selectedClipId: string | null,
  selectedTransitionId: string | null,
): boolean {
  return activeMonitor === "program" && (selectedClipId != null || selectedTransitionId != null);
}