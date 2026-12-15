import type { A1AudioEffectStub } from "../clip-schema";
import {
  A1_EFFECT_STACK_MAX,
  audioCatalogEntryForKind,
  defaultAudioParamsForKind,
  isPack0AudioEffectKind,
  normalizeAudioEffectParams,
  type Pack0AudioEffectKind,
} from "./audioEffectCatalog";

export function newA1AudioEffectId(): string {
  return `afx-${crypto.randomUUID().slice(0, 8)}`;
}

export function normalizeA1AudioEffect(raw: A1AudioEffectStub): A1AudioEffectStub {
  if (!isPack0AudioEffectKind(raw.kind)) {
    return { ...raw, enabled: false, params: raw.params ?? {} };
  }
  return {
    id: raw.id,
    kind: raw.kind,
    enabled: raw.enabled !== false,
    params: normalizeAudioEffectParams(raw.kind, raw.params),
  };
}

export function normalizeA1AudioEffects(
  effects: A1AudioEffectStub[] | undefined,
): A1AudioEffectStub[] {
  return effects?.length ? effects.slice(0, A1_EFFECT_STACK_MAX).map(normalizeA1AudioEffect) : [];
}

export function createPack0AudioEffect(kind: Pack0AudioEffectKind): A1AudioEffectStub {
  return {
    id: newA1AudioEffectId(),
    kind,
    enabled: true,
    params: defaultAudioParamsForKind(kind),
  };
}

export function enabledA1AudioEffectCount(effects: A1AudioEffectStub[] | undefined): number {
  return effects?.filter((x) => x.enabled !== false).length ?? 0;
}

export function a1AudioEffectDisplayLabel(effect: A1AudioEffectStub): string {
  return audioCatalogEntryForKind(effect.kind)?.label ?? effect.kind;
}