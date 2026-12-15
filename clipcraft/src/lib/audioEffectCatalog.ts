/**
 * Audio Pack 0 — kinds map to FFmpeg audio filters in `ffmpeg.rs` (`a1_audio_effects_filter_fragment`).
 */

import type { ClipEffectParams } from "./effectCatalog";

export const A1_EFFECT_STACK_MAX = 5;

export type Pack0AudioEffectKind = "highpass" | "compressor";

export type AudioEffectParams = ClipEffectParams & {
  /** High-pass cutoff Hz (highpass). */
  cutoffHz?: number;
  /** Compressor threshold dB (acompressor). */
  thresholdDb?: number;
  /** Compressor ratio (acompressor). */
  ratio?: number;
};

export type AudioEffectParamKey = keyof AudioEffectParams;

export type AudioEffectParamDef = {
  key: AudioEffectParamKey;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
};

export type AudioEffectCatalogEntry = {
  kind: Pack0AudioEffectKind;
  label: string;
  defaults: AudioEffectParams;
  params: AudioEffectParamDef[];
  /** No live program preview in Pack 0. */
  exportOnly?: boolean;
};

export const PACK0_AUDIO_EFFECT_CATALOG: AudioEffectCatalogEntry[] = [
  {
    kind: "highpass",
    label: "High-pass",
    defaults: { cutoffHz: 80 },
    params: [{ key: "cutoffHz", label: "Cutoff", min: 20, max: 800, step: 5, unit: "Hz" }],
    exportOnly: true,
  },
  {
    kind: "compressor",
    label: "Compressor",
    defaults: { thresholdDb: -18, ratio: 3 },
    params: [
      { key: "thresholdDb", label: "Threshold", min: -60, max: 0, step: 1, unit: "dB" },
      { key: "ratio", label: "Ratio", min: 1, max: 20, step: 0.5 },
    ],
    exportOnly: true,
  },
];

const catalogByKind = new Map(PACK0_AUDIO_EFFECT_CATALOG.map((e) => [e.kind, e]));

export function isPack0AudioEffectKind(raw: string): raw is Pack0AudioEffectKind {
  return catalogByKind.has(raw as Pack0AudioEffectKind);
}

export function audioCatalogEntryForKind(
  kind: string,
): AudioEffectCatalogEntry | undefined {
  return isPack0AudioEffectKind(kind) ? catalogByKind.get(kind) : undefined;
}

export function defaultAudioParamsForKind(kind: Pack0AudioEffectKind): AudioEffectParams {
  return { ...(catalogByKind.get(kind)?.defaults ?? {}) };
}

export function normalizeAudioEffectParams(
  kind: Pack0AudioEffectKind,
  raw: AudioEffectParams | undefined,
): AudioEffectParams {
  const entry = catalogByKind.get(kind);
  if (!entry) return raw ?? {};
  const out: AudioEffectParams = { ...entry.defaults };
  for (const def of entry.params) {
    const v = raw?.[def.key];
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    out[def.key] = Math.min(def.max, Math.max(def.min, v));
  }
  return out;
}