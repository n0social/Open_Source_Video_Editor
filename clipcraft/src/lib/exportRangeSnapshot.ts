import type { SequenceExportRange } from "../types";

/** Values captured when the export modal opens (compare before encode). */
export type ExportRangeSnapshot = {
  exportIn: number | null;
  exportOut: number | null;
  sequenceDuration: number;
};

export function captureExportRangeSnapshot(
  exportRange: SequenceExportRange,
  sequenceDuration: number,
): ExportRangeSnapshot {
  return {
    exportIn: exportRange.exportIn,
    exportOut: exportRange.exportOut,
    sequenceDuration,
  };
}

function exportMarkerEq(a: number | null, b: number | null): boolean {
  if (a === null && b === null) return true;
  if (a === null || b === null) return false;
  return Math.abs(a - b) < 1e-4;
}

export function exportRangeSnapshotChanged(
  snapshot: ExportRangeSnapshot | null,
  exportRange: SequenceExportRange,
  sequenceDuration: number,
): boolean {
  if (!snapshot) return false;
  return (
    !exportMarkerEq(snapshot.exportIn, exportRange.exportIn) ||
    !exportMarkerEq(snapshot.exportOut, exportRange.exportOut) ||
    Math.abs(snapshot.sequenceDuration - sequenceDuration) > 1e-4
  );
}
