import type { ActiveMonitor } from "../types";

/** Timeline trim / inspector edits require program focus and a selected clip. */
export function canEditClip(
  activeMonitor: ActiveMonitor,
  selectedClipId: string | null,
): boolean {
  return activeMonitor === "program" && selectedClipId != null;
}