import { create } from 'zustand';
import type { PlaybackState, RepeatMode, Track } from '@mp/player-core/native';
import { audioDriver, engine, engineReady } from '../lib/engine';
import { bindPlaybackRecovery } from './playbackRecovery';

export type SleepTimerMode = 'off' | '15m' | '30m' | '45m' | '60m' | 'end_of_track';

const REPEAT_CYCLE: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' };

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
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  clearError: () => void;
}

/** Bumped by every new play request, so a late radio never lands on a newer queue. */
let queueRequest = 0;
let sleepTimerInterval: ReturnType<typeof setInterval> | null = null;

function clearSleepInterval() {
  if (sleepTimerInterval) {
    clearInterval(sleepTimerInterval);
    sleepTimerInterval = null;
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
  error: null,

  playTracks: async (tracks, startIndex = 0) => {
    queueRequest += 1;
    await engineReady;
    engine.setQueue(tracks, startIndex, true);
  },

  /** Plays one song now, then fills the queue with YouTube Music's radio for it. */
  playWithRadio: async (track) => {
    const request = ++queueRequest;
    await engineReady;
    engine.setQueue([track], 0, true);
    try {
      const radio = await engine.getNextRadio(track.videoId);
      // Compare requests, not videoIds: playback recovery may have swapped in another upload.
      if (request !== queueRequest) return;
      const queued = engine.getQueue();
      // Includes the requested song: if it failed and got swapped, its own id must not come back.
      const seen = new Set([track.videoId, ...queued.map((t) => t.videoId)]);
      const upNext = radio.queue.filter((t) => !seen.has(t.videoId));
      // One queue swap instead of one event per song. autoPlay false keeps the song playing.
      engine.setQueue([...queued, ...upNext], engine.getCurrentIndex(), false);
    } catch {
      // A missing radio only means a shorter queue.
    }
  },

  playIndex: async (index) => {
    await engineReady;
    await engine.play(index).catch(() => {});
  },

  togglePlay: async () => {
    await engineReady;
    await engine.togglePlay().catch(() => {});
  },

  next: () => engine.next().catch(() => {}),
  previous: () => engine.previous().catch(() => {}),
  seek: (seconds) => engine.seek(seconds),

  setVolume: (volume) => {
    engine.setVolume(volume);
    set({ isMuted: volume === 0 });
  },

  toggleMute: () => {
    const { isMuted, volume } = get();
    engine.setVolume(isMuted ? volume || 1 : 0);
    set({ isMuted: !isMuted });
  },

  toggleShuffle: () => {
    const isShuffle = !get().isShuffle;
    engine.setShuffle(isShuffle);
    set({ isShuffle });
  },

  toggleRepeat: () => {
    const repeatMode = REPEAT_CYCLE[get().repeatMode];
    engine.setRepeatMode(repeatMode);
    set({ repeatMode });
  },

  setPlaybackRate: (rate) => {
    const clamped = Math.max(0.5, Math.min(2.0, rate));
    audioDriver.setPlaybackRate(clamped);
    set({ playbackRate: clamped });
  },

  setSleepTimer: (mode) => {
    clearSleepInterval();
    if (mode === 'off') {
      set({ sleepTimerMode: 'off', sleepTimerRemaining: null });
      return;
    }
    if (mode === 'end_of_track') {
      set({ sleepTimerMode: 'end_of_track', sleepTimerRemaining: null });
      return;
    }
    const minutes = Number.parseInt(mode, 10) || 15;
    let remaining = minutes * 60;
    set({ sleepTimerMode: mode, sleepTimerRemaining: remaining });
    sleepTimerInterval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearSleepInterval();
        set({ sleepTimerMode: 'off', sleepTimerRemaining: null });
        const { playbackState, togglePlay } = get();
        if (playbackState === 'playing') void togglePlay();
      } else {
        set({ sleepTimerRemaining: remaining });
      }
    }, 1000);
  },

  toggleInfiniteRadio: () => set((s) => ({ infiniteRadio: !s.infiniteRadio })),

  setQueueFilter: async (filter) => {
    set({ queueFilter: filter });
    const current = get().currentTrack;
    if (!current) return;
    const request = ++queueRequest;
    try {
      const radio = await engine.getNextRadio(current.videoId);
      if (request !== queueRequest) return;
      const idx = engine.getCurrentIndex();
      const head = engine.getQueue().slice(0, Math.max(0, idx + 1));
      const seen = new Set(head.map((t) => t.videoId));
      const next = radio.queue.filter((t) => !seen.has(t.videoId));
      engine.setQueue([...head, ...next], idx, false);
    } catch {
      // Keep current queue on filter failure.
    }
  },

  addToQueue: (track) => {
    const queue = engine.getQueue();
    const idx = engine.getCurrentIndex();
    if (queue.length === 0) {
      void get().playTracks([track], 0);
      return;
    }
    engine.setQueue([...queue, track], idx, false);
  },

  playNext: (track) => {
    const queue = engine.getQueue();
    const idx = engine.getCurrentIndex();
    if (queue.length === 0) {
      void get().playTracks([track], 0);
      return;
    }
    const nextQueue = [...queue];
    nextQueue.splice(Math.max(0, idx + 1), 0, track);
    engine.setQueue(nextQueue, idx, false);
  },

  removeFromQueue: (index) => engine.removeFromQueue(index),

  moveQueueItem: (fromIndex, toIndex) => {
    const queue = [...engine.getQueue()];
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= queue.length || toIndex >= queue.length) return;
    const currentIdx = engine.getCurrentIndex();
    const [moved] = queue.splice(fromIndex, 1);
    queue.splice(toIndex, 0, moved);
    let nextIdx = currentIdx;
    if (currentIdx === fromIndex) nextIdx = toIndex;
    else if (fromIndex < currentIdx && toIndex >= currentIdx) nextIdx = currentIdx - 1;
    else if (fromIndex > currentIdx && toIndex <= currentIdx) nextIdx = currentIdx + 1;
    engine.setQueue(queue, nextIdx, false);
  },

  clearQueue: () => {
    const current = get().currentTrack;
    if (current) engine.setQueue([current], 0, false);
    else engine.setQueue([], -1, false);
  },

  clearError: () => set({ error: null }),
}));

engine.on('queueChange', (queue) => usePlayerStore.setState({ queue: [...queue] }));
engine.on('trackChange', (track, index) => {
  const prev = usePlayerStore.getState();
  if (prev.currentTrack && prev.currentTime >= 5) {
    void import('./library').then(({ useLibraryStore }) =>
      useLibraryStore.getState().recordHistory(prev.currentTrack!, prev.currentTime * 1000)
    );
  }
  usePlayerStore.setState({ currentTrack: track ? { ...track } : null, currentIndex: index });
});
engine.on('stateChange', (playbackState) => usePlayerStore.setState({ playbackState }));
engine.on('timeUpdate', (currentTime) => usePlayerStore.setState({ currentTime }));
engine.on('durationChange', (duration) => usePlayerStore.setState({ duration }));
engine.on('volumeChange', (volume) => {
  if (volume > 0) usePlayerStore.setState({ volume });
});
bindPlaybackRecovery((error) => usePlayerStore.setState({ error }));
