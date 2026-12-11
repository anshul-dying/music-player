export type SleepTimerMode = 'off' | '15m' | '30m' | '45m' | '60m' | 'end_of_track';
export type AudioQuality = 'auto' | 'opus' | 'aac';
export type EqPresetName = 'Flat' | 'Bass Boost' | 'Vocal' | 'Late Night' | 'Electronic' | 'Custom';

export const EQ_PRESETS: Record<Exclude<EqPresetName, 'Custom'>, readonly number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass Boost': [6, 5, 4, 2, 0, 0, 0, 1, 2, 2],
  Vocal: [-2, -2, 0, 2, 4, 5, 4, 2, 1, 0],
  'Late Night': [3, 2, 1, 0, -1, -1, 0, 1, 2, 3],
  Electronic: [5, 4, 2, 0, -2, 1, 2, 4, 5, 4],
};

export const PREF_KEYS = {
  eq: 'ganegan-dsp-eq',
  loud: 'ganegan-dsp-loudness',
  cf: 'ganegan-crossfade-sec',
  q: 'ganegan-audio-quality',
  sb: 'ganegan-sponsorblock',
} as const;

export const clampDb = (db: number) => (Number.isFinite(db) ? Math.max(-12, Math.min(12, db)) : 0);
export const normBands = (b: readonly number[]) => Array.from({ length: 10 }, (_, i) => clampDb(b[i] ?? 0));
export const savePref = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export function readInitialPrefs() {
  const p = {
    eqEnabled: true,
    eqPreset: 'Flat' as EqPresetName,
    eqBands: [...EQ_PRESETS.Flat],
    loudnessNormalization: false,
    crossfadeSec: 0,
    audioQuality: 'auto' as AudioQuality,
    sponsorBlock: false,
  };
  try {
    const eq = JSON.parse(localStorage.getItem(PREF_KEYS.eq) || 'null');
    if (eq) {
      if (typeof eq.enabled === 'boolean') p.eqEnabled = eq.enabled;
      if (typeof eq.preset === 'string') p.eqPreset = eq.preset as EqPresetName;
      if (Array.isArray(eq.bands)) p.eqBands = normBands(eq.bands);
    }
    const loud = localStorage.getItem(PREF_KEYS.loud);
    if (loud !== null) p.loudnessNormalization = loud === 'true';
    const cf = Number(localStorage.getItem(PREF_KEYS.cf));
    if (Number.isFinite(cf)) p.crossfadeSec = Math.max(0, Math.min(12, Math.round(cf)));
    const q = localStorage.getItem(PREF_KEYS.q);
    if (q === 'auto' || q === 'opus' || q === 'aac') p.audioQuality = q;
    const sb = localStorage.getItem(PREF_KEYS.sb);
    if (sb !== null) p.sponsorBlock = sb === 'true';
  } catch {
    /* ignore */
  }
  return p;
}
