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
}

export type ExportQuality = "high" | "balanced" | "compact";

export interface ExportProgress {
  phase: string;
  current: number;
  total: number;
  message: string;
}