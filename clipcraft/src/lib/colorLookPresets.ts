import { NEUTRAL_CLIP_COLOR, type ClipColor } from "../clip-schema";

export type ColorLookPresetId = "none" | "grayscale" | "cinematic";

export type ColorLookPreset = {
  id: ColorLookPresetId;
  label: string;
  color: ClipColor;
};

export const COLOR_LOOK_PRESETS: ColorLookPreset[] = [
  { id: "none", label: "None", color: { ...NEUTRAL_CLIP_COLOR } },
  {
    id: "grayscale",
    label: "Grayscale",
    color: { exposure: 0, contrast: 110, saturation: 0, temperature: 0 },
  },
  {
    id: "cinematic",
    label: "Cinematic",
    color: { exposure: -5, contrast: 115, saturation: 85, temperature: 12 },
  },
];

function colorMatchesPreset(color: ClipColor, preset: ClipColor): boolean {
  return (
    color.exposure === preset.exposure &&
    color.contrast === preset.contrast &&
    color.saturation === preset.saturation &&
    color.temperature === preset.temperature
  );
}

/** Best-effort match of slider values to a built-in look (custom slider edits → none). */
export function detectColorLookPreset(color: ClipColor): ColorLookPresetId {
  for (const preset of COLOR_LOOK_PRESETS) {
    if (preset.id === "none") continue;
    if (colorMatchesPreset(color, preset.color)) return preset.id;
  }
  if (colorMatchesPreset(color, NEUTRAL_CLIP_COLOR)) return "none";
  return "none";
}

export function colorForLookPreset(id: ColorLookPresetId): ClipColor {
  const hit = COLOR_LOOK_PRESETS.find((p) => p.id === id);
  return hit ? { ...hit.color } : { ...NEUTRAL_CLIP_COLOR };
}