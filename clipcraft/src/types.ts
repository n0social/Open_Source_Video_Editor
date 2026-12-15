import type { A1AudioEffectStub, ClipColor, ClipEffectStub, ClipTransform, ClipVideo } from "./clip-schema";
import type { ClipAudioMix } from "./lib/audioLevels";
import type { TransitionType } from "./lib/transitionCatalog";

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
  /** Container / stream frame rate when probed (B-1.13-04/05). */
  sourceFps?: number;
  /** Display rotation from metadata in degrees (B-1.13-05); export rotate is V1.18. */
  rotationDeg?: number;
  hasAudio: boolean;
  hasVideo: boolean;
}

/** How V1 clip audio relates to A1 (V1.7). */
export type ClipAudioLink = "linked" | "detached" | "off";

export type TextClipAlignment = "left" | "center" | "right";

export interface TitleClipStyle {
  text: string;
  fontFamily: string;
  fontSize: number;
  /** CSS-style hex, e.g. #ffffff */
  color: string;
  alignment: TextClipAlignment;
}

export const DEFAULT_TITLE_STYLE: TitleClipStyle = {
  text: "Title",
  fontFamily: "sans-serif",
  fontSize: 72,
  color: "#ffffff",
  alignment: "center",
};

/** B-1.15-01: text title on V2 (no media asset). */
export interface TextTimelineClip {
  id: string;
  kind: "text";
  label: string;
  /** Timeline duration uses trim span; trimIn is always 0. */
  trimIn: number;
  trimOut: number;
  style: TitleClipStyle;
}

export interface TimelineClip extends ClipAudioMix {
  id: string;
  assetId: string;
  sourcePath: string;
  label: string;
  /** Seconds into the source file */
  trimIn: number;
  /** Seconds into the source file */
  trimOut: number;
  /** When set, linked A1 uses these instead of video trim (L/J / split edit prep). */
  audioTrimIn?: number;
  audioTrimOut?: number;
  transform?: ClipTransform;
  color?: ClipColor;
  video?: ClipVideo;
  /**
   * Per-clip video filter stack (V1 / V2 media clips only). Order matches export.
   * Not used for cut transitions — those live in the sequence `transitions[]` array.
   */
  effects?: ClipEffectStub[];
  a1Effects?: A1AudioEffectStub[];
  a1EffectsSchema?: number;
  /** V1.18: playback speed on timeline (100 = realtime). */
  speedPercent?: number;
  /** V1.18: when true, export uses atempo chain so pitch stays natural. */
  maintainPitch?: boolean;
  /** V1.7: linked audio on A1; detached = independent A1 copy; off = no A1 from this clip. */
  audioLink?: ClipAudioLink;
}

/** Clip on audio track A1 (mirrors or extends V1). */
export interface A1TimelineClip extends ClipAudioMix {
  id: string;
  assetId: string;
  sourcePath: string;
  label: string;
  trimIn: number;
  trimOut: number;
  /** Set when this row mirrors a V1 clip. */
  linkedVideoClipId?: string;
  linkState?: "linked" | "detached" | "standalone";
  a1Effects?: A1AudioEffectStub[];
  a1EffectsSchema?: number;
}

export type A1TrackItem = A1TimelineClip | TimelineGap;

/** Empty span after lift delete (Premiere-style). */
export type TimelineGap = {
  id: string;
  kind: "gap";
  duration: number;
};

export type TimelineTrackItem = TimelineClip | TextTimelineClip | TimelineGap;

/**
 * Cut transition on V1 between two adjacent timeline clips (outgoing tail + incoming head).
 * Stored on the sequence, not on `TimelineClip.effects`. Export blends pre-rendered segments.
 */
export type TimelineTransition = {
  id: string;
  type: TransitionType;
  /** Outgoing clip at the edit point (must be immediately before `trailingClipId` on V1). */
  leadingClipId: string;
  /** Incoming clip at the edit point. */
  trailingClipId: string;
  durationFrames: number;
};

/** @deprecated Use `TimelineTransition` — cross dissolve remains the default type. */
export type CrossDissolveTransition = TimelineTransition & { type: "crossDissolve" };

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

/** V1 / V2 video track header state (B-1.16-03). */
export type VideoTrackId = "v1" | "v2";

export type VideoTrackFlags = {
  v1Hidden: boolean;
  v2Hidden: boolean;
  v1Locked: boolean;
  v2Locked: boolean;
};

export const DEFAULT_VIDEO_TRACK_FLAGS: VideoTrackFlags = {
  v1Hidden: false,
  v2Hidden: false,
  v1Locked: false,
  v2Locked: false,
};

/** B-1.19-01: sequence marker on collapsed timeline (seconds). */
export type MarkerColorId = "green" | "red" | "blue" | "yellow" | "purple" | "cyan";

export const MARKER_COLOR_HEX: Record<MarkerColorId, string> = {
  green: "#3ecf8e",
  red: "#e85d75",
  blue: "#5b9cf5",
  yellow: "#e8c547",
  purple: "#b07ce8",
  cyan: "#47d4e8",
};

export interface SequenceMarker {
  id: string;
  /** Seconds on collapsed program timeline. */
  time: number;
  name: string;
  color: MarkerColorId;
}

/** B-1.19-02: export in/out on sequence timeline (seconds); either may be unset. */
export type SequenceExportRange = {
  exportIn: number | null;
  exportOut: number | null;
};

export const EMPTY_EXPORT_RANGE: SequenceExportRange = {
  exportIn: null,
  exportOut: null,
};