import type { ClipTransform } from "../clip-schema";

/** Inset from sequence edge for corner PiP presets (sequence pixels). */
export const PIP_EDGE_MARGIN_PX = 48;

export type PipPresetId =
  | "tl-25"
  | "tr-25"
  | "bl-25"
  | "br-25"
  | "center-25"
  | "tl-33"
  | "tr-33"
  | "bl-33"
  | "br-33"
  | "center-33";

export type PipPreset = {
  id: PipPresetId;
  label: string;
  scalePercent: number;
  corner: "tl" | "tr" | "bl" | "br" | "center";
};

export const PIP_PRESETS: PipPreset[] = [
  { id: "tl-25", label: "TL 25%", scalePercent: 25, corner: "tl" },
  { id: "tr-25", label: "TR 25%", scalePercent: 25, corner: "tr" },
  { id: "bl-25", label: "BL 25%", scalePercent: 25, corner: "bl" },
  { id: "br-25", label: "BR 25%", scalePercent: 25, corner: "br" },
  { id: "center-25", label: "Center 25%", scalePercent: 25, corner: "center" },
  { id: "tl-33", label: "TL 33%", scalePercent: 33, corner: "tl" },
  { id: "tr-33", label: "TR 33%", scalePercent: 33, corner: "tr" },
  { id: "bl-33", label: "BL 33%", scalePercent: 33, corner: "bl" },
  { id: "br-33", label: "BR 33%", scalePercent: 33, corner: "br" },
  { id: "center-33", label: "Center 33%", scalePercent: 33, corner: "center" },
];

/**
 * Map a PiP preset to sequence-space transform (center-origin offsets match program CSS preview).
 */
export function pipPresetTransform(
  preset: PipPreset,
  sequenceWidth: number,
  sequenceHeight: number,
  marginPx = PIP_EDGE_MARGIN_PX,
): ClipTransform {
  const scalePercent = preset.scalePercent;
  const s = scalePercent / 100;
  const halfW = (sequenceWidth * s) / 2;
  const halfH = (sequenceHeight * s) / 2;
  const cx = sequenceWidth / 2;
  const cy = sequenceHeight / 2;

  let positionX = 0;
  let positionY = 0;

  switch (preset.corner) {
    case "tl":
      positionX = -cx + marginPx + halfW;
      positionY = -cy + marginPx + halfH;
      break;
    case "tr":
      positionX = cx - marginPx - halfW;
      positionY = -cy + marginPx + halfH;
      break;
    case "bl":
      positionX = -cx + marginPx + halfW;
      positionY = cy - marginPx - halfH;
      break;
    case "br":
      positionX = cx - marginPx - halfW;
      positionY = cy - marginPx - halfH;
      break;
    case "center":
      break;
  }

  return {
    scalePercent,
    positionX: Math.round(positionX),
    positionY: Math.round(positionY),
    rotationDeg: 0,
    anchorX: 0.5,
    anchorY: 0.5,
  };
}

export function pipPresetById(id: PipPresetId): PipPreset | undefined {
  return PIP_PRESETS.find((p) => p.id === id);
}