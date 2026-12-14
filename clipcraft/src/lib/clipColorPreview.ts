import {
  NEUTRAL_CLIP_COLOR,
  withClipVideoDefaults,
  type ClipColor,
} from "../clip-schema";

export function clipColorIsNeutral(color: Partial<ClipColor> | undefined): boolean {
  const c = { ...NEUTRAL_CLIP_COLOR, ...color };
  return (
    c.exposure === 0 &&
    c.contrast === 100 &&
    c.saturation === 100 &&
    c.temperature === 0
  );
}

export function clipColorCssFilter(color: Partial<ClipColor> | undefined): string | undefined {
  const c = withClipVideoDefaults({ color }).color;
  if (clipColorIsNeutral(c)) return undefined;

  const parts: string[] = [];
  const brightness = 1 + (c.exposure / 100) * 0.3;
  const contrast = c.contrast / 100;
  const saturate = c.saturation / 100;
  parts.push(`brightness(${brightness.toFixed(3)})`);
  parts.push(`contrast(${contrast.toFixed(3)})`);
  parts.push(`saturate(${saturate.toFixed(3)})`);

  if (c.temperature !== 0) {
    const t = c.temperature / 100;
    if (t > 0) {
      parts.push(`sepia(${(t * 0.35).toFixed(3)})`);
    } else {
      parts.push(`hue-rotate(${(t * 30).toFixed(1)}deg)`);
    }
  }

  return parts.join(" ");
}
