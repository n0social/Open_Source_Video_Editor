import type { ClipEffectStub } from "../clip-schema";
import {
  catalogEntryForKind,
  defaultParamsForKind,
  EFFECT_STACK_MAX,
  isPack1EffectKind,
  normalizeEffectParams,
  type Pack1EffectKind,
} from "./effectCatalog";

export function newClipEffectId(): string {
  return `fx-${crypto.randomUUID().slice(0, 8)}`;
}

export function normalizeClipEffect(raw: ClipEffectStub): ClipEffectStub {
  const enabled = raw.enabled !== false;
  if (!isPack1EffectKind(raw.kind)) {
    return { ...raw, enabled: false, params: raw.params ?? {} };
  }
  return {
    id: raw.id,
    kind: raw.kind,
    enabled,
    params: normalizeEffectParams(raw.kind, raw.params),
  };
}

export function normalizeClipEffects(effects: ClipEffectStub[] | undefined): ClipEffectStub[] {
  if (!effects?.length) return [];
  return effects.slice(0, EFFECT_STACK_MAX).map(normalizeClipEffect);
}

export function createPack1Effect(kind: Pack1EffectKind): ClipEffectStub {
  return {
    id: newClipEffectId(),
    kind,
    enabled: true,
    params: defaultParamsForKind(kind),
  };
}

export function clipHasFxBadge(clip: {
  effects?: ClipEffectStub[];
  speedPercent?: number;
}): boolean {
  const stack = clip.effects?.some((e) => e.enabled !== false) ?? false;
  const speed = clip.speedPercent != null && Math.abs(clip.speedPercent - 100) >= 1;
  return stack || speed;
}

export function enabledEffectCount(effects: ClipEffectStub[] | undefined): number {
  return effects?.filter((e) => e.enabled !== false).length ?? 0;
}

export function effectDisplayLabel(effect: ClipEffectStub): string {
  return catalogEntryForKind(effect.kind)?.label ?? effect.kind;
}