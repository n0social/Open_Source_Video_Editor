import type { CSSProperties } from "react";
import type { ClipEffectStub } from "../clip-schema";
import {
  catalogEntryForKind,
  normalizeEffectParams,
  type ClipEffectParams,
} from "./effectCatalog";
import { normalizeClipEffects } from "./clipEffects";

const BLUR_SIGMA_TO_PX = 2.5;
const BLUR_PX_CAP = 48;

export type EffectPreviewTier = "full" | "approx" | "export-only";

export function effectPreviewTier(kind: string): EffectPreviewTier {
  switch (kind) {
    case "noise":
    case "posterize":
      return "export-only";
    case "gblur":
    case "crop":
    case "pixelize":
    case "sharpen":
    case "vignette":
      return "approx";
    default:
      return "export-only";
  }
}

export type ClipEffectsPreviewContext = {
  /** Monitor display width / sequence width (blur & mosaic feel match export). */
  displayScale: number;
};

export type ClipProgramPreviewFromEffects = {
  effectsFilter?: string;
  videoStyle?: CSSProperties;
  innerStyle?: CSSProperties;
  vignetteStyle?: CSSProperties;
  hasExportOnlyEnabled: boolean;
};

function blurPxForSigma(sigma: number, displayScale: number): number {
  const px = sigma * BLUR_SIGMA_TO_PX * displayScale;
  return Math.min(BLUR_PX_CAP, Math.max(0, px));
}

function sharpenContrast(amount: number): string {
  const factor = 1 + 0.08 * amount;
  return `contrast(${factor.toFixed(3)})`;
}

function vignetteOverlayAlpha(strength: number): number {
  return Math.min(0.92, Math.max(0, (strength / 100) * 0.85));
}

function buildEffectsFilterParts(
  effects: ClipEffectStub[],
  displayScale: number,
): { filterParts: string[]; cropInset: string | null; pixelizeBlock: number | null; vignetteStrength: number | null } {
  const filterParts: string[] = [];
  let cropInset: string | null = null;
  let pixelizeBlock: number | null = null;
  let vignetteStrength: number | null = null;

  for (const effect of effects) {
    if (effect.enabled === false) continue;
    const params = normalizeEffectParams(effect.kind, effect.params);
    switch (effect.kind) {
      case "gblur": {
        const sigma = params.sigma ?? 4;
        const px = blurPxForSigma(sigma, displayScale);
        if (px > 0.25) filterParts.push(`blur(${px.toFixed(2)}px)`);
        break;
      }
      case "sharpen": {
        const amount = params.amount ?? 1;
        filterParts.push(sharpenContrast(amount));
        break;
      }
      case "crop": {
        cropInset = cropClipPathInset(params);
        break;
      }
      case "pixelize": {
        const block = params.blockSize ?? 16;
        pixelizeBlock = Math.max(1, block * displayScale);
        break;
      }
      case "vignette": {
        vignetteStrength = params.strength ?? 40;
        break;
      }
      default:
        break;
    }
  }

  return { filterParts, cropInset, pixelizeBlock, vignetteStrength };
}

function cropClipPathInset(params: ClipEffectParams): string | null {
  const top = params.topPercent ?? 0;
  const right = params.rightPercent ?? 0;
  const bottom = params.bottomPercent ?? 0;
  const left = params.leftPercent ?? 0;
  if (top + right + bottom + left < 0.1) return null;
  return `inset(${top}% ${right}% ${bottom}% ${left}%)`;
}

export function mergeProgramCssFilter(
  colorFilter: string | undefined,
  effectsFilter: string | undefined,
): string | undefined {
  const parts = [colorFilter, effectsFilter].filter((p): p is string => !!p?.trim());
  if (!parts.length) return undefined;
  return parts.join(" ");
}

export function clipEffectsPreviewFromEffects(
  effects: ClipEffectStub[] | undefined,
  ctx: ClipEffectsPreviewContext,
): ClipProgramPreviewFromEffects {
  const normalized = normalizeClipEffects(effects);
  const displayScale = Math.max(0.1, ctx.displayScale || 1);

  let hasExportOnlyEnabled = false;
  for (const e of normalized) {
    if (e.enabled === false) continue;
    if (effectPreviewTier(e.kind) === "export-only") hasExportOnlyEnabled = true;
  }

  const { filterParts, cropInset, pixelizeBlock, vignetteStrength } = buildEffectsFilterParts(
    normalized,
    displayScale,
  );

  const effectsFilter = filterParts.length ? filterParts.join(" ") : undefined;

  const videoStyle: CSSProperties = {};
  if (cropInset) videoStyle.clipPath = cropInset;

  let innerStyle: CSSProperties | undefined;
  if (pixelizeBlock != null && pixelizeBlock >= 2) {
    const b = pixelizeBlock;
    innerStyle = {
      width: "100%",
      height: "100%",
      overflow: "hidden",
      display: "grid",
      placeItems: "center",
    };
    const inv = 1 / b;
    videoStyle.width = `${b * 100}%`;
    videoStyle.height = `${b * 100}%`;
    videoStyle.transform = `scale(${inv})`;
    videoStyle.transformOrigin = "center center";
    videoStyle.imageRendering = "pixelated";
  }

  let vignetteStyle: CSSProperties | undefined;
  if (vignetteStrength != null && vignetteStrength > 0.5) {
    const alpha = vignetteOverlayAlpha(vignetteStrength);
    vignetteStyle = {
      background: `radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,${alpha.toFixed(3)}) 100%)`,
    };
  }

  const hasVisual =
    !!effectsFilter ||
    !!cropInset ||
    pixelizeBlock != null ||
    vignetteStyle != null;

  if (!hasVisual && !hasExportOnlyEnabled) {
    return { hasExportOnlyEnabled: false };
  }

  return {
    effectsFilter,
    videoStyle: Object.keys(videoStyle).length ? videoStyle : undefined,
    innerStyle,
    vignetteStyle,
    hasExportOnlyEnabled,
  };
}

export function previewTierLabel(tier: EffectPreviewTier): string {
  switch (tier) {
    case "approx":
      return "Approx preview";
    case "export-only":
      return "Export only";
    default:
      return "Preview";
  }
}

export function catalogPreviewTier(kind: string): EffectPreviewTier {
  if (!catalogEntryForKind(kind)) return "export-only";
  return effectPreviewTier(kind);
}