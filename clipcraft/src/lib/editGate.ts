/** Timeline clips are editable; bin selection is preview-only until the clip is on the sequence. */
export function canEditClip(
  monitorSource: "timeline" | "bin",
  selectedClipId: string | null,
): boolean {
  return monitorSource === "timeline" && selectedClipId != null;
}
