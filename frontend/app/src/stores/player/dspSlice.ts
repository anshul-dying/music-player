import {
  EQ_FREQUENCIES,
  EQ_PRESETS,
  type EqPresetName,
  type PlayerEngine,
  normalizeEqBands,
} from '@mp/player-core';
import type { StoreGet, StoreSet } from './types';

const EQ_STORAGE_KEY = 'ganegan-dsp-eq';
const LOUDNESS_STORAGE_KEY = 'ganegan-dsp-loudness';
const CROSSFADE_STORAGE_KEY = 'ganegan-crossfade-sec';
const SPONSORBLOCK_STORAGE_KEY = 'ganegan-sponsorblock';

function readInitialDsp() {
  const defaults = {
    eqEnabled: true,
    eqPreset: 'Flat' as EqPresetName,
    eqBands: [...EQ_PRESETS.Flat],
    loudnessNormalization: true,
    crossfadeSeconds: 0,
    sponsorBlockEnabled: false,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const eqRaw = localStorage.getItem(EQ_STORAGE_KEY);
    if (eqRaw) {
      const parsed = JSON.parse(eqRaw);
      if (typeof parsed.enabled === 'boolean') defaults.eqEnabled = parsed.enabled;
      if (typeof parsed.preset === 'string') defaults.eqPreset = parsed.preset as EqPresetName;
      if (Array.isArray(parsed.bands)) defaults.eqBands = normalizeEqBands(parsed.bands);
    }
    const loudRaw = localStorage.getItem(LOUDNESS_STORAGE_KEY);
    if (loudRaw !== null) defaults.loudnessNormalization = loudRaw !== 'false';
    const cfRaw = localStorage.getItem(CROSSFADE_STORAGE_KEY);
    if (cfRaw !== null) {
      const n = Number(cfRaw);
      if (Number.isFinite(n)) defaults.crossfadeSeconds = Math.max(0, Math.min(12, n));
    }
    const sbRaw = localStorage.getItem(SPONSORBLOCK_STORAGE_KEY);
    if (sbRaw !== null) defaults.sponsorBlockEnabled = sbRaw === 'true';
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function persistEq(enabled: boolean, preset: EqPresetName, bands: number[]) {
  try {
    localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify({ enabled, preset, bands }));
  } catch {
    // ignore
  }
}

export const createDspSlice = (set: StoreSet, get: StoreGet) => {
  const initial = readInitialDsp();

  return {
    eqEnabled: initial.eqEnabled,
    eqPreset: initial.eqPreset,
    eqBands: initial.eqBands,
    loudnessNormalization: initial.loudnessNormalization,
    crossfadeSeconds: initial.crossfadeSeconds,
    sponsorBlockEnabled: initial.sponsorBlockEnabled,

    syncDspToEngine: (engine: PlayerEngine | null) => {
      if (!engine) return;
      const state = get();
      const dsp = engine.getDspGraph?.();
      if (dsp) {
        dsp.setEqEnabled(state.eqEnabled);
        dsp.setEqBands(state.eqBands);
        dsp.setLoudnessNormalization(state.loudnessNormalization);
      }
      engine.setCrossfadeSeconds?.(state.crossfadeSeconds);
      engine.setSponsorBlockEnabled?.(state.sponsorBlockEnabled);
    },

    setEqEnabled: (enabled: boolean) => {
      set({ eqEnabled: enabled });
      persistEq(enabled, get().eqPreset, get().eqBands);
      get().engine?.getDspGraph?.().setEqEnabled(enabled);
    },

    setEqPreset: (preset: EqPresetName) => {
      const bands =
        preset === 'Custom' ? [...get().eqBands] : [...EQ_PRESETS[preset]];
      set({ eqPreset: preset, eqBands: bands });
      persistEq(get().eqEnabled, preset, bands);
      get().engine?.getDspGraph?.().setEqBands(bands);
    },

    setEqBand: (index: number, db: number) => {
      if (index < 0 || index >= EQ_FREQUENCIES.length) return;
      const nextBands = normalizeEqBands(
        get().eqBands.map((v, i) => (i === index ? db : v))
      );
      set({ eqPreset: 'Custom', eqBands: nextBands });
      persistEq(get().eqEnabled, 'Custom', nextBands);
      get().engine?.getDspGraph?.().setEqBands(nextBands);
    },

    setLoudnessNormalization: (enabled: boolean) => {
      set({ loudnessNormalization: enabled });
      try {
        localStorage.setItem(LOUDNESS_STORAGE_KEY, String(enabled));
      } catch {
        // ignore
      }
      get().engine?.getDspGraph?.().setLoudnessNormalization(enabled);
    },

    setCrossfadeSeconds: (seconds: number) => {
      const clamped = Math.max(0, Math.min(12, Math.round(seconds)));
      set({ crossfadeSeconds: clamped });
      try {
        localStorage.setItem(CROSSFADE_STORAGE_KEY, String(clamped));
      } catch {
        // ignore
      }
      get().engine?.setCrossfadeSeconds?.(clamped);
    },

    setSponsorBlockEnabled: (enabled: boolean) => {
      set({ sponsorBlockEnabled: enabled });
      try {
        localStorage.setItem(SPONSORBLOCK_STORAGE_KEY, String(enabled));
      } catch {
        // ignore
      }
      get().engine?.setSponsorBlockEnabled?.(enabled);
    },
  };
};
