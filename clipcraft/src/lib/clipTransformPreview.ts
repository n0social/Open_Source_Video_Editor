import type { CSSProperties } from "react";
import {
  NEUTRAL_CLIP_TRANSFORM,
  NEUTRAL_CLIP_VIDEO,
  type ClipTransform,
  type ClipVideo,
} from "../clip-schema";

export function clipTransformPreviewStyle(
  transform: Partial<ClipTransform> | undefined,
  video: Partial<ClipVideo> | undefined,
): CSSProperties {
  const t = { ...NEUTRAL_CLIP_TRANSFORM, ...transform };
  const v = { ...NEUTRAL_CLIP_VIDEO, ...video };
  const scale = t.scalePercent / 100;
  return {
    transform: `translate(${t.positionX}px, ${t.positionY}px) scale(${scale}) rotate(${t.rotationDeg}deg)`,
    transformOrigin: `${t.anchorX * 100}% ${t.anchorY * 100}%`,
    opacity: v.opacityPercent / 100,
  };
}

export function frameRatesDiffer(
  sourceFps: number | undefined,
  sequenceFps: number,
  tolerance = 0.55,
): boolean {
  if (sourceFps === undefined || !Number.isFinite(sourceFps) || sourceFps <= 0) return false;
  return Math.abs(sourceFps - sequenceFps) > tolerance;
}