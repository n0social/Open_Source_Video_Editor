import type { ClipEffectParams } from "../clip-schema";

export const A1_EFFECT_STACK_MAX = 8;

export const PACK0_AUDIO_EFFECT_KINDS = ["placeholder"] as const;
export type Pack0AudioEffectKind = (typeof PACK0_AUDIO_EFFECT_KINDS)[number];

export const PACK0_AUDIO_EFFECT_CATALOG = [
  { kind: "placeholder" as const, label: "Placeholder (no-op)", defaults: {} as ClipEffectParams },
];

export function isPack0AudioEffectKind(kind: string): kind is Pack0AudioEffectKind {
  return (PACK0_AUDIO_EFFECT_KINDS as readonly string[]).includes(kind);
}

export function audioCatalogEntryForKind(kind: string) {
  return PACK0_AUDIO_EFFECT_CATALOG.find((e) => e.kind === kind);
}

export function defaultAudioParamsForKind(_kind: Pack0AudioEffectKind): ClipEffectParams {
  return {};
}

export function normalizeAudioEffectParams(
  kind: Pack0AudioEffectKind,
  raw: ClipEffectParams | undefined,
): ClipEffectParams {
  return { ...defaultAudioParamsForKind(kind), ...raw };
}