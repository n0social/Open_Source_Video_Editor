/** Shared clip audio mix fields (V1.8). */
export type ClipAudioMix = {
  /** Decibels relative to source; 0 = unity. */
  audioGainDb?: number;
  audioMuted?: boolean;
};

export const DEFAULT_AUDIO_GAIN_DB = 0;
export const MIN_AUDIO_GAIN_DB = -60;
export const MAX_AUDIO_GAIN_DB = 12;

export function normalizeGainDb(db: number | undefined): number {
  if (db === undefined || !Number.isFinite(db)) return DEFAULT_AUDIO_GAIN_DB;
  return Math.max(MIN_AUDIO_GAIN_DB, Math.min(MAX_AUDIO_GAIN_DB, db));
}

export function gainDbToLinear(db: number): number {
  if (db <= MIN_AUDIO_GAIN_DB + 0.01) return 0;
  return 10 ** (db / 20);
}

export function effectiveClipVolume(mix: ClipAudioMix | undefined): number {
  if (mix?.audioMuted) return 0;
  return gainDbToLinear(normalizeGainDb(mix?.audioGainDb));
}