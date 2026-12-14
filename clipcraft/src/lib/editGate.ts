import type { ActiveMonitor } from "../types";

/** Timeline trim / inspector edits require program focus and a selected clip. */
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