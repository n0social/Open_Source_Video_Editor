/**
 * Shared clip video schema (v1) — transform, color, effects placeholders.
 * See `CLIP_SCHEMA.md`. Inspector UI and FFmpeg filters ship in B-1.13-06…08.
 */

import type { TransitionType } from "./lib/transitionCatalog";

export type ClipBlendMode = "normal" | "multiply" | "screen" | "overlay";

export interface ClipVideo {
  /** 0–100; 100 = fully opaque. */
  opacityPercent: number;
  blendMode: ClipBlendMode;
}

export interface ClipTransform {
  /** Uniform scale; 100 = neutral (identity). */
  scalePercent: number;
  /** Sequence-space offset in pixels; 0 = centered default. */
  positionX: number;
  positionY: number;
  /** Degrees clockwise; 0 = neutral. */
  rotationDeg: number;
  /** Normalized anchor 0–1 in clip bounds; 0.5 = center. */
  anchorX: number;
  anchorY: number;
}

export interface ClipColor {
  /** UI-style exposure offset; 0 = neutral. */
  exposure: number;
  /** 100 = neutral contrast. */
  contrast: number;
  /** 100 = neutral saturation. */
  saturation: number;
  /** Cool (−) … warm (+); 0 = neutral white balance. */
  temperature: number;
}

/** Stacked clip effects (Pack 1+); export order matches array order after transform/color. */
export interface ClipEffectParams {
  sigma?: number;
  amount?: number;
  strength?: number;
  blockSize?: number;
  levels?: number;
  leftPercent?: number;
  rightPercent?: number;
  topPercent?: number;
  bottomPercent?: number;
  cutoffHz?: number;
  thresholdDb?: number;
  ratio?: number;
}

export type A1AudioEffectStub = ClipEffectStub;
export const A1_EFFECTS_SCHEMA_VERSION = 1 as const;

export interface ClipEffectStub {
  id: string;
  kind: string;
  enabled?: boolean;
  params?: ClipEffectParams;
}

export const NEUTRAL_CLIP_TRANSFORM: ClipTransform = {
  scalePercent: 100,
  positionX: 0,
  positionY: 0,
  rotationDeg: 0,
  anchorX: 0.5,
  anchorY: 0.5,
};

export const NEUTRAL_CLIP_VIDEO: ClipVideo = {
  opacityPercent: 100,
  blendMode: "normal",
};

export const NEUTRAL_CLIP_COLOR: ClipColor = {
  exposure: 0,
  contrast: 100,
  saturation: 100,
  temperature: 0,
};

export type ClipVideoFields = {
  transform?: Partial<ClipTransform>;
  color?: Partial<ClipColor>;
  video?: Partial<ClipVideo>;
  effects?: ClipEffectStub[];
};

export function withClipVideoDefaults<T extends ClipVideoFields & object>(
  clip: T,
): T & { transform: ClipTransform; color: ClipColor; video: ClipVideo } {
  return {
    ...clip,
    transform: { ...NEUTRAL_CLIP_TRANSFORM, ...clip.transform },
    color: { ...NEUTRAL_CLIP_COLOR, ...clip.color },
    video: { ...NEUTRAL_CLIP_VIDEO, ...clip.video },
  };
}

/** Payload fragment for `export_project` (snake_case wire format). */
export interface ExportClipWire {
  clip_id?: string;
  source_path: string;
  trim_in_secs: number;
  trim_out_secs: number;
  audio_gain_db: number;
  audio_muted: boolean;
  transform: {
    scale_percent: number;
    position_x: number;
    position_y: number;
    rotation_deg: number;
    anchor_x: number;
    anchor_y: number;
  };
  color: {
    exposure: number;
    contrast: number;
    saturation: number;
    temperature: number;
  };
  opacity_percent: number;
  blend_mode: string;
  a1_effects?: Array<{ id: string; kind: string; enabled?: boolean; params?: Record<string, number | undefined> }>;
  effects?: Array<{
    id: string;
    kind: string;
    enabled?: boolean;
    params?: {
      sigma?: number;
      amount?: number;
      strength?: number;
      block_size?: number;
      levels?: number;
      left_percent?: number;
      right_percent?: number;
      top_percent?: number;
      bottom_percent?: number;
    };
  }>;
  speed_percent?: number;
  maintain_pitch?: boolean;
}

function effectParamsToExportWire(params: ClipEffectParams | undefined) {
  if (!params) return undefined;
  const wire: Record<string, number> = {};
  if (params.sigma !== undefined) wire.sigma = params.sigma;
  if (params.amount !== undefined) wire.amount = params.amount;
  if (params.strength !== undefined) wire.strength = params.strength;
  if (params.blockSize !== undefined) wire.block_size = params.blockSize;
  if (params.levels !== undefined) wire.levels = params.levels;
  if (params.leftPercent !== undefined) wire.left_percent = params.leftPercent;
  if (params.rightPercent !== undefined) wire.right_percent = params.rightPercent;
  if (params.topPercent !== undefined) wire.top_percent = params.topPercent;
  if (params.bottomPercent !== undefined) wire.bottom_percent = params.bottomPercent;
  if (params.cutoffHz !== undefined) wire.cutoff_hz = params.cutoffHz;
  if (params.thresholdDb !== undefined) wire.threshold_db = params.thresholdDb;
  if (params.ratio !== undefined) wire.ratio = params.ratio;
  return Object.keys(wire).length ? wire : undefined;
}

function a1AudioEffectsToExportWire(effects: A1AudioEffectStub[] | undefined) {
  if (!effects?.length) return undefined;
  return effects.map((e) => effectStubToExportWire(e));
}

function effectStubToExportWire(e: ClipEffectStub) {
  const params = effectParamsToExportWire(e.params);
  return {
    id: e.id,
    kind: e.kind,
    enabled: e.enabled,
    ...(params ? { params } : {}),
  };
}

export interface ExportTransitionWire {
  leading_clip_id: string;
  trailing_clip_id: string;
  duration_secs: number;
  transition_type: TransitionType;
}

/** V2 overlay placement for composite export (B-1.16-04). */
export interface ExportOverlayClipWire extends ExportClipWire {
  timeline_start_secs: number;
  overlay_kind?: "video" | "text";
  text?: string;
  font_size?: number;
  font_color?: string;
  text_alignment?: string;
}

export function timelineClipToExportWire(clip: {
  id?: string;
  sourcePath: string;
  trimIn: number;
  trimOut: number;
  audioGainDb?: number;
  audioMuted?: boolean;
  transform?: Partial<ClipTransform>;
  color?: Partial<ClipColor>;
  video?: Partial<ClipVideo>;
  effects?: ClipEffectStub[];
  a1Effects?: A1AudioEffectStub[];
  speedPercent?: number;
  maintainPitch?: boolean;
}): ExportClipWire {
  const { transform, color, video, effects } = withClipVideoDefaults(clip);
  const a1EffectsWire = a1AudioEffectsToExportWire(clip.a1Effects);
  const speedPercent = clip.speedPercent ?? 100;
  const maintainPitch = clip.maintainPitch !== false;
  return {
    ...(clip.id ? { clip_id: clip.id } : {}),
    source_path: clip.sourcePath,
    trim_in_secs: clip.trimIn,
    trim_out_secs: clip.trimOut,
    audio_gain_db: clip.audioGainDb ?? 0,
    audio_muted: clip.audioMuted ?? false,
    transform: {
      scale_percent: transform.scalePercent,
      position_x: transform.positionX,
      position_y: transform.positionY,
      rotation_deg: transform.rotationDeg,
      anchor_x: transform.anchorX,
      anchor_y: transform.anchorY,
    },
    color: {
      exposure: color.exposure,
      contrast: color.contrast,
      saturation: color.saturation,
      temperature: color.temperature,
    },
    opacity_percent: video.opacityPercent,
    blend_mode: video.blendMode,
    effects: effects?.length ? effects.map((e) => effectStubToExportWire(e)) : undefined,
    ...(a1EffectsWire ? { a1_effects: a1EffectsWire } : {}),
    ...(Math.abs(speedPercent - 100) >= 1e-6 ? { speed_percent: speedPercent } : {}),
    ...(!maintainPitch ? { maintain_pitch: false } : {}),
  };
}

export function timelineClipToExportOverlayWire(
  clip: Parameters<typeof timelineClipToExportWire>[0],
  timelineStartSecs: number,
): ExportOverlayClipWire {
  return {
    ...timelineClipToExportWire(clip),
    timeline_start_secs: timelineStartSecs,
    overlay_kind: "video",
  };
}

export function textClipToExportOverlayWire(
  clip: import("./types").TextTimelineClip,
  timelineStartSecs: number,
): ExportOverlayClipWire {
  const duration = clip.trimOut - clip.trimIn;
  return {
    clip_id: clip.id,
    source_path: "",
    trim_in_secs: 0,
    trim_out_secs: duration,
    audio_gain_db: 0,
    audio_muted: true,
    transform: {
      scale_percent: 100,
      position_x: 0,
      position_y: 0,
      rotation_deg: 0,
      anchor_x: 0.5,
      anchor_y: 0.5,
    },
    color: { exposure: 0, contrast: 100, saturation: 100, temperature: 0 },
    opacity_percent: 100,
    blend_mode: "normal",
    timeline_start_secs: timelineStartSecs,
    overlay_kind: "text",
    text: clip.style.text,
    font_size: clip.style.fontSize,
    font_color: clip.style.color,
    text_alignment: clip.style.alignment,
  };
}