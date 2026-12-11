import { create } from 'zustand';
import type { PlaybackState, RepeatMode, Track } from '@mp/player-core/native';
import { audioDriver, engine, engineReady } from '../lib/engine';
import { bindOsMediaListeners, syncOsMediaMetadata, syncOsMediaPlayback } from '../lib/osMedia';
import { bindPlaybackRecovery } from './playbackRecovery';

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

const REPEAT_CYCLE: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' };
const KEYS = { eq: 'ganegan-dsp-eq', loud: 'ganegan-dsp-loudness', cf: 'ganegan-crossfade-sec', q: 'ganegan-audio-quality', sb: 'ganegan-sponsorblock' } as const;
const clampDb = (db: number) => (Number.isFinite(db) ? Math.max(-12, Math.min(12, db)) : 0);
const normBands = (b: readonly number[]) => Array.from({ length: 10 }, (_, i) => clampDb(b[i] ?? 0));
const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

function readInitialPrefs() {
  const p = { eqEnabled: true, eqPreset: 'Flat' as EqPresetName, eqBands: [...EQ_PRESETS.Flat], loudnessNormalization: true, crossfadeSec: 0, audioQuality: 'auto' as AudioQuality, sponsorBlock: false };
  try {
    const eq = JSON.parse(localStorage.getItem(KEYS.eq) || 'null');
    if (eq) {
      if (typeof eq.enabled === 'boolean') p.eqEnabled = eq.enabled;
      if (typeof eq.preset === 'string') p.eqPreset = eq.preset as EqPresetName;
      if (Array.isArray(eq.bands)) p.eqBands = normBands(eq.bands);
    }
    const loud = localStorage.getItem(KEYS.loud);
    if (loud !== null) p.loudnessNormalization = loud !== 'false';
    const cf = Number(localStorage.getItem(KEYS.cf));
    if (Number.isFinite(cf)) p.crossfadeSec = Math.max(0, Math.min(12, Math.round(cf)));
    const q = localStorage.getItem(KEYS.q);
    if (q === 'auto' || q === 'opus' || q === 'aac') p.audioQuality = q;
    const sb = localStorage.getItem(KEYS.sb);
    if (sb !== null) p.sponsorBlock = sb === 'true';
  } catch { /* ignore */ }
  return p;
}

interface PlayerState {
  queue: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  playbackState: PlaybackState;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;
  sleepTimerMode: SleepTimerMode;
  sleepTimerRemaining: number | null;
  infiniteRadio: boolean;
  queueFilter: string;
  eqEnabled: boolean;
  eqBands: number[];
  eqPreset: EqPresetName;
  loudnessNormalization: boolean;
  crossfadeSec: number;
  audioQuality: AudioQuality;
  sponsorBlock: boolean;
  error: string | null;

  playTracks: (tracks: Track[], startIndex?: number) => Promise<void>;
  playWithRadio: (track: Track) => Promise<void>;
  playIndex: (index: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  seek: (seconds: number) => Promise<void>;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setPlaybackRate: (rate: number) => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
  toggleInfiniteRadio: () => void;
  setQueueFilter: (filter: string) => Promise<void>;
  setEqEnabled: (enabled: boolean) => void;
  setEqBand: (index: number, db: number) => void;
  setEqPreset: (preset: EqPresetName) => void;
  resetEq: () => void;
  setLoudnessNormalization: (enabled: boolean) => void;
  setCrossfadeSec: (sec: number) => void;
  setAudioQuality: (quality: AudioQuality) => void;
  setSponsorBlock: (enabled: boolean) => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  clearError: () => void;
}

let queueRequest = 0;
let radioFetchingFor: string | null = null;
let sleepTimerInterval: ReturnType<typeof setInterval> | null = null;
let eqDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const clearSleep = () => { if (sleepTimerInterval) { clearInterval(sleepTimerInterval); sleepTimerInterval = null; } };
const syncEqDebounced = (enabled: boolean, bands: number[]) => {
  if (eqDebounceTimer) clearTimeout(eqDebounceTimer);
  eqDebounceTimer = setTimeout(() => audioDriver.setEqualizer(enabled, bands), 60);
};

async function appendInfiniteRadio(track: Track): Promise<void> {
  if (!usePlayerStore.getState().infiniteRadio || radioFetchingFor === track.videoId) return;
  const req = queueRequest;
  radioFetchingFor = track.videoId;
  try {
    const radio = await engine.getNextRadio(track.videoId);
    if (req !== queueRequest || !usePlayerStore.getState().infiniteRadio) return;
    const queued = engine.getQueue();
    const seen = new Set(queued.map((t) => t.videoId));
    const upNext = radio.queue.filter((t) => !seen.has(t.videoId));
    if (upNext.length > 0) engine.setQueue([...queued, ...upNext], engine.getCurrentIndex(), false);
  } catch { /* ignore */ } finally {
    if (radioFetchingFor === track.videoId) radioFetchingFor = null;
  }
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  queue: [],
  currentIndex: -1,
  currentTrack: null,
  playbackState: 'idle',
  currentTime: 0,
  duration: 0,
  volume: 1,
  isMuted: false,
  isShuffle: false,
  repeatMode: 'off',
  playbackRate: 1.0,
  sleepTimerMode: 'off',
  sleepTimerRemaining: null,
  infiniteRadio: true,
  queueFilter: 'All',
  ...readInitialPrefs(),
  error: null,

  playTracks: async (tracks, startIndex = 0) => {
    queueRequest += 1;
    await engineReady;
    engine.setQueue(tracks, startIndex, true);
  },

  playWithRadio: async (track) => {
    const req = ++queueRequest;
    await engineReady;
    engine.setQueue([track], 0, true);
    try {
      const radio = await engine.getNextRadio(track.videoId);
      if (req !== queueRequest) return;
      const queued = engine.getQueue();
      const seen = new Set([track.videoId, ...queued.map((t) => t.videoId)]);
      engine.setQueue([...queued, ...radio.queue.filter((t) => !seen.has(t.videoId))], engine.getCurrentIndex(), false);
    } catch { /* ignore */ }
  },

  playIndex: async (index) => { await engineReady; await engine.play(index).catch(() => {}); },
  togglePlay: async () => { await engineReady; await engine.togglePlay().catch(() => {}); },
  next: async () => {
    const { infiniteRadio, currentTrack } = get();
    if (infiniteRadio && currentTrack && engine.getCurrentIndex() >= engine.getQueue().length - 1) await appendInfiniteRadio(currentTrack);
    await engine.next().catch(() => {});
  },
  previous: () => engine.previous().catch(() => {}),
  seek: (seconds) => engine.seek(seconds),
  setVolume: (volume) => { engine.setVolume(volume); set({ isMuted: volume === 0 }); },
  toggleMute: () => { const { isMuted, volume } = get(); engine.setVolume(isMuted ? volume || 1 : 0); set({ isMuted: !isMuted }); },
  toggleShuffle: () => { const isShuffle = !get().isShuffle; engine.setShuffle(isShuffle); set({ isShuffle }); },
  toggleRepeat: () => { const repeatMode = REPEAT_CYCLE[get().repeatMode]; engine.setRepeatMode(repeatMode); set({ repeatMode }); },
  setPlaybackRate: (rate) => { const c = Math.max(0.5, Math.min(2.0, rate)); audioDriver.setPlaybackRate(c); set({ playbackRate: c }); },

  setSleepTimer: (mode) => {
    clearSleep();
    if (mode === 'off' || mode === 'end_of_track') { set({ sleepTimerMode: mode, sleepTimerRemaining: null }); return; }
    let remaining = (Number.parseInt(mode, 10) || 15) * 60;
    set({ sleepTimerMode: mode, sleepTimerRemaining: remaining });
    sleepTimerInterval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearSleep();
        set({ sleepTimerMode: 'off', sleepTimerRemaining: null });
        if (get().playbackState === 'playing') void get().togglePlay();
      } else set({ sleepTimerRemaining: remaining });
    }, 1000);
  },

  toggleInfiniteRadio: () => set((s) => ({ infiniteRadio: !s.infiniteRadio })),

  setQueueFilter: async (filter) => {
    set({ queueFilter: filter });
    const current = get().currentTrack;
    if (!current) return;
    const req = ++queueRequest;
    try {
      const radio = await engine.getNextRadio(current.videoId);
      if (req !== queueRequest) return;
      const idx = engine.getCurrentIndex();
      const head = engine.getQueue().slice(0, Math.max(0, idx + 1));
      const seen = new Set(head.map((t) => t.videoId));
      engine.setQueue([...head, ...radio.queue.filter((t) => !seen.has(t.videoId))], idx, false);
    } catch { /* ignore */ }
  },

  setEqEnabled: (eqEnabled) => {
    const { eqPreset, eqBands } = get();
    set({ eqEnabled });
    save(KEYS.eq, JSON.stringify({ enabled: eqEnabled, preset: eqPreset, bands: eqBands }));
    audioDriver.setEqualizer(eqEnabled, eqBands);
  },
  setEqBand: (index, db) => {
    if (index < 0 || index >= 10) return;
    const eqBands = normBands(get().eqBands.map((v, i) => (i === index ? db : v)));
    set({ eqPreset: 'Custom', eqBands });
    save(KEYS.eq, JSON.stringify({ enabled: get().eqEnabled, preset: 'Custom', bands: eqBands }));
    syncEqDebounced(get().eqEnabled, eqBands);
  },
  setEqPreset: (eqPreset) => {
    const eqBands = eqPreset === 'Custom' ? [...get().eqBands] : [...EQ_PRESETS[eqPreset]];
    set({ eqPreset, eqBands });
    save(KEYS.eq, JSON.stringify({ enabled: get().eqEnabled, preset: eqPreset, bands: eqBands }));
    audioDriver.setEqualizer(get().eqEnabled, eqBands);
  },
  resetEq: () => get().setEqPreset('Flat'),
  setLoudnessNormalization: (loudnessNormalization) => { set({ loudnessNormalization }); save(KEYS.loud, String(loudnessNormalization)); audioDriver.setLoudnorm(loudnessNormalization); },
  setCrossfadeSec: (sec) => { const c = Math.max(0, Math.min(12, Math.round(sec))); set({ crossfadeSec: c }); save(KEYS.cf, String(c)); audioDriver.setGapless(c === 0); engine.setCrossfadeSeconds?.(c); },
  setAudioQuality: (audioQuality) => { set({ audioQuality }); save(KEYS.q, audioQuality); },
  setSponsorBlock: (sponsorBlock) => { set({ sponsorBlock }); save(KEYS.sb, String(sponsorBlock)); engine.setSponsorBlockEnabled?.(sponsorBlock); },

  addToQueue: (track) => {
    const q = engine.getQueue();
    if (q.length === 0) void get().playTracks([track], 0);
    else engine.setQueue([...q, track], engine.getCurrentIndex(), false);
  },
  playNext: (track) => {
    const q = engine.getQueue();
    const idx = engine.getCurrentIndex();
    if (q.length === 0) { void get().playTracks([track], 0); return; }
    const nextQ = [...q];
    nextQ.splice(Math.max(0, idx + 1), 0, track);
    engine.setQueue(nextQ, idx, false);
  },
  removeFromQueue: (index) => engine.removeFromQueue(index),
  moveQueueItem: (from, to) => {
    const q = [...engine.getQueue()];
    if (from < 0 || to < 0 || from >= q.length || to >= q.length) return;
    const cur = engine.getCurrentIndex();
    const [moved] = q.splice(from, 1);
    q.splice(to, 0, moved);
    const nextIdx = cur === from ? to : from < cur && to >= cur ? cur - 1 : from > cur && to <= cur ? cur + 1 : cur;
    engine.setQueue(q, nextIdx, false);
  },
  clearQueue: () => { const c = get().currentTrack; engine.setQueue(c ? [c] : [], c ? 0 : -1, false); },
  clearError: () => set({ error: null }),
}));

void engineReady.then(() => {
  const s = usePlayerStore.getState();
  audioDriver.setEqualizer(s.eqEnabled, s.eqBands);
  audioDriver.setLoudnorm(s.loudnessNormalization);
  audioDriver.setGapless(s.crossfadeSec === 0);
  engine.setCrossfadeSeconds?.(s.crossfadeSec);
  engine.setSponsorBlockEnabled?.(s.sponsorBlock);
});

engine.on('queueChange', (queue) => usePlayerStore.setState({ queue: [...queue] }));
engine.on('trackChange', (track, index) => {
  const prev = usePlayerStore.getState();
  if (prev.currentTrack && prev.currentTime >= 5) {
    void import('./library').then(({ useLibraryStore }) => useLibraryStore.getState().recordHistory(prev.currentTrack!, prev.currentTime * 1000));
  }
  usePlayerStore.setState({ currentTrack: track ? { ...track } : null, currentIndex: index });
  syncOsMediaMetadata(track);
  if (track && prev.infiniteRadio && index >= engine.getQueue().length - 1) void appendInfiniteRadio(track);
});
engine.on('stateChange', (playbackState) => {
  usePlayerStore.setState({ playbackState });
  syncOsMediaPlayback(playbackState === 'playing', usePlayerStore.getState().currentTime);
});
engine.on('timeUpdate', (currentTime) => usePlayerStore.setState({ currentTime }));
engine.on('durationChange', (duration) => usePlayerStore.setState({ duration }));
engine.on('volumeChange', (volume) => { if (volume > 0) usePlayerStore.setState({ volume }); });
bindPlaybackRecovery((error) => usePlayerStore.setState({ error }));
bindOsMediaListeners({
  onPlay: () => { if (usePlayerStore.getState().playbackState !== 'playing') void usePlayerStore.getState().togglePlay(); },
  onPause: () => { if (usePlayerStore.getState().playbackState === 'playing') void usePlayerStore.getState().togglePlay(); },
  onToggle: () => void usePlayerStore.getState().togglePlay(),
  onNext: () => void usePlayerStore.getState().next(),
  onPrevious: () => void usePlayerStore.getState().previous(),
  onStop: () => { void audioDriver.stop(); usePlayerStore.setState({ playbackState: 'idle', currentTime: 0 }); },
  onSeek: (seconds) => void usePlayerStore.getState().seek(seconds),
});
