export const EQ_FREQUENCIES = [
  32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
] as const;

export const EQ_BAND_LABELS = [
  '32Hz',
  '64Hz',
  '125Hz',
  '250Hz',
  '500Hz',
  '1kHz',
  '2kHz',
  '4kHz',
  '8kHz',
  '16kHz',
] as const;

export type EqPresetName =
  | 'Flat'
  | 'Bass Boost'
  | 'Vocal'
  | 'Late Night'
  | 'Electronic'
  | 'Custom';

export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;

export const EQ_PRESETS: Record<Exclude<EqPresetName, 'Custom'>, readonly number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass Boost': [6, 5, 4, 2, 0, 0, 0, 1, 2, 2],
  Vocal: [-2, -2, 0, 2, 4, 5, 4, 2, 1, 0],
  'Late Night': [3, 2, 1, 0, -1, -1, 0, 1, 2, 3],
  Electronic: [5, 4, 2, 0, -2, 1, 2, 4, 5, 4],
};

export function clampEqGainDb(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return Math.max(EQ_MIN_DB, Math.min(EQ_MAX_DB, db));
}

export function normalizeEqBands(bands: readonly number[]): number[] {
  return EQ_FREQUENCIES.map((_, idx) => clampEqGainDb(bands[idx] ?? 0));
}

export function getBiquadFilterType(index: number): BiquadFilterType {
  if (index === 0) return 'lowshelf';
  if (index === EQ_FREQUENCIES.length - 1) return 'highshelf';
  return 'peaking';
}

export const REPLAY_GAIN_MIN_LINEAR = 0.15;
export const REPLAY_GAIN_MAX_LINEAR = 2.0;

/**
 * Computes a peak-safe linear gain multiplier from InnerTube `loudnessDb`.
 * InnerTube reports `loudnessDb` relative to -14 LUFS (positive = louder).
 */
export function computeReplayGainFactor(
  loudnessDb?: number | null,
  enabled = true
): number {
  if (!enabled || loudnessDb === undefined || loudnessDb === null || !Number.isFinite(loudnessDb)) {
    return 1.0;
  }
  const linear = Math.pow(10, -loudnessDb / 20);
  return Math.max(REPLAY_GAIN_MIN_LINEAR, Math.min(REPLAY_GAIN_MAX_LINEAR, linear));
}

/**
 * Equal-power crossfade curve for smooth transitions without a midpoint volume dip.
 */
export function equalPowerGains(progress: number): { fadeOut: number; fadeIn: number } {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return {
    fadeOut: Math.cos((p * Math.PI) / 2),
    fadeIn: Math.sin((p * Math.PI) / 2),
  };
}
