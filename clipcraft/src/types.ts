import type { ClipColor, ClipEffectStub, ClipTransform } from "./clip-schema";

export type ActiveMonitor = "source" | "program";

export type SourceIoMarks = {
  markIn: number | null;
  markOut: number | null;
};

export interface MediaAsset {
  id: string;
  path: string;
  name: string;
  duration: number;
  width?: number;
  height?: number;
  hasAudio: boolean;
  hasVideo: boolean;
}

export interface TimelineClip {
  id: string;
  assetId: string;
  sourcePath: string;
  label: string;
  /** Seconds into the source file */
  trimIn: number;
  /** Seconds into the source file */
  trimOut: number;
  transform?: ClipTransform;
  color?: ClipColor;
  effects?: ClipEffectStub[];
}

/** Empty span after lift delete (Premiere-style). */
export type TimelineGap = {
  id: string;
  kind: "gap";
  duration: number;
};

export type TimelineTrackItem = TimelineClip | TimelineGap;

export type DeleteMode = "lift" | "ripple";

export type ExportQuality = "high" | "balanced" | "compact";

export interface ExportProgress {
  phase: string;
  current: number;
  total: number;
  message: string;
}

/** `export-started` event payload (see `src-tauri/README.md`). */
export interface ExportStartedPayload {
  output_path: string;
  clip_count: number;
  quality: ExportQuality;
}

/** `export-finished` event payload; not emitted when `export_project` rejects. */
export interface ExportFinishedPayload {
  output_path: string;
}