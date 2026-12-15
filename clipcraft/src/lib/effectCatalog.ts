/**
 * Pack 1 effects catalog — kinds map 1:1 to FFmpeg filters in `ffmpeg.rs`.
 */

export const EFFECT_STACK_MAX = 5;

export type Pack1EffectKind =
  | "gblur"
  | "noise"
  | "pixelize"
  | "posterize"
  | "crop"
  | "sharpen"
  | "vignette";

export type ClipEffectParams = {
  /** Gaussian blur sigma (gblur). */
  sigma?: number;
  /** Unsharp luma_amount (sharpen). */
  amount?: number;
  /** Noise strength 0–100 (maps to FFmpeg noise alls). */
  strength?: number;
  /** Mosaic block size in pixels (pixelize via scale). */
  blockSize?: number;
  /** Posterize color levels 2–32. */
  levels?: number;
  /** Crop edges as percent of frame width/height (0–49 each side). */
  leftPercent?: number;
  rightPercent?: number;
  topPercent?: number;
  bottomPercent?: number;
};

export type EffectParamKey = keyof ClipEffectParams;

export type EffectParamDef = {
  key: EffectParamKey;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
};

export type EffectCatalogEntry = {
  kind: Pack1EffectKind;
  label: string;
  defaults: ClipEffectParams;
  params: EffectParamDef[];
};

export const PACK1_EFFECT_CATALOG: EffectCatalogEntry[] = [
  {
    kind: "gblur",
    label: "Gaussian Blur",
    defaults: { sigma: 4 },
    params: [{ key: "sigma", label: "Sigma", min: 0.5, max: 32, step: 0.5 }],
  },
  {
    kind: "noise",
    label: "Noise",
    defaults: { strength: 12 },
    params: [{ key: "strength", label: "Strength", min: 1, max: 80, step: 1 }],
  },
  {
    kind: "pixelize",
    label: "Mosaic",
    defaults: { blockSize: 16 },
    params: [{ key: "blockSize", label: "Block size", min: 4, max: 64, step: 1, unit: "px" }],
  },
  {
    kind: "posterize",
    label: "Posterize",
    defaults: { levels: 6 },
    params: [{ key: "levels", label: "Levels", min: 2, max: 32, step: 1 }],
  },
  {
    kind: "crop",
    label: "Crop",
    defaults: {
      leftPercent: 0,
      rightPercent: 0,
      topPercent: 0,
      bottomPercent: 0,
    },
    params: [
      { key: "leftPercent", label: "Left", min: 0, max: 45, step: 1, unit: "%" },
      { key: "rightPercent", label: "Right", min: 0, max: 45, step: 1, unit: "%" },
      { key: "topPercent", label: "Top", min: 0, max: 45, step: 1, unit: "%" },
      { key: "bottomPercent", label: "Bottom", min: 0, max: 45, step: 1, unit: "%" },
    ],
  },
  {
    kind: "sharpen",
    label: "Sharpen",
    defaults: { amount: 1 },
    params: [{ key: "amount", label: "Amount", min: 0.5, max: 2, step: 0.1 }],
  },
  {
    kind: "vignette",
    label: "Vignette",
    defaults: { strength: 40 },
    params: [{ key: "strength", label: "Strength", min: 1, max: 100, step: 1, unit: "%" }],
  },
];

const byKind = new Map(PACK1_EFFECT_CATALOG.map((e) => [e.kind, e]));

export function catalogEntryForKind(kind: string): EffectCatalogEntry | undefined {
  return byKind.get(kind as Pack1EffectKind);
}

export function defaultParamsForKind(kind: string): ClipEffectParams {
  return { ...(catalogEntryForKind(kind)?.defaults ?? {}) };
}

export function isPack1EffectKind(kind: string): kind is Pack1EffectKind {
  return byKind.has(kind as Pack1EffectKind);
}

export function normalizeEffectParams(
  kind: string,
  raw: ClipEffectParams | undefined,
): ClipEffectParams {
  const entry = catalogEntryForKind(kind);
  if (!entry) return raw ?? {};
  const out: ClipEffectParams = { ...entry.defaults, ...raw };
  for (const def of entry.params) {
    const v = out[def.key];
    if (typeof v !== "number" || Number.isNaN(v)) {
      out[def.key] = entry.defaults[def.key];
      continue;
    }
    out[def.key] = Math.min(def.max, Math.max(def.min, v));
  }
  return out;
}