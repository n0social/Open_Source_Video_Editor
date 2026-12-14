/**
 * Shared clip video schema (v1) — transform, color, effects placeholders.
 * See `CLIP_SCHEMA.md`. Inspector UI and FFmpeg filters ship in B-1.13-06…08.
 */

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

/** Reserved for V1.14+ stacked effects; not rendered in v1 schema export. */
export interface ClipEffectStub {
  id: string;
  kind: string;
  enabled?: boolean;
}

export const NEUTRAL_CLIP_TRANSFORM: ClipTransform = {
  scalePercent: 100,
  positionX: 0,
  positionY: 0,
  rotationDeg: 0,
  anchorX: 0.5,
  anchorY: 0.5,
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
  effects?: ClipEffectStub[];
};

export function withClipVideoDefaults<T extends ClipVideoFields & object>(
  clip: T,
): T & { transform: ClipTransform; color: ClipColor } {
  return {
    ...clip,
    transform: { ...NEUTRAL_CLIP_TRANSFORM, ...clip.transform },
    color: { ...NEUTRAL_CLIP_COLOR, ...clip.color },
  };
}

/** Payload fragment for `export_project` (snake_case wire format). */
export interface ExportClipWire {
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
  effects?: Array<{
    id: string;
    kind: string;
    enabled?: boolean;
  }>;
}

export function timelineClipToExportWire(clip: {
  sourcePath: string;
  trimIn: number;
  trimOut: number;
  audioGainDb?: number;
  audioMuted?: boolean;
  transform?: Partial<ClipTransform>;
  color?: Partial<ClipColor>;
  effects?: ClipEffectStub[];
}): ExportClipWire {
  const { transform, color, effects } = withClipVideoDefaults(clip);
  return {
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
    effects: effects?.length
      ? effects.map((e) => ({
          id: e.id,
          kind: e.kind,
          enabled: e.enabled,
        }))
      : undefined,
  };
}