import { create } from 'zustand';
import type { PlaybackState, RepeatMode, Track } from '@mp/player-core/native';
import { engine, engineReady } from '../lib/engine';
import { bindPlaybackRecovery } from './playbackRecovery';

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
  removeFromQueue: (index: number) => void;
  clearError: () => void;
}

/** Bumped by every new play request, so a late radio never lands on a newer queue. */
let queueRequest = 0;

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

  removeFromQueue: (index) => engine.removeFromQueue(index),
  clearError: () => set({ error: null }),
}));

engine.on('queueChange', (queue) => usePlayerStore.setState({ queue: [...queue] }));
engine.on('trackChange', (track, index) =>
  usePlayerStore.setState({ currentTrack: track ? { ...track } : null, currentIndex: index }),
);
engine.on('stateChange', (playbackState) => usePlayerStore.setState({ playbackState }));
engine.on('timeUpdate', (currentTime) => usePlayerStore.setState({ currentTime }));
engine.on('durationChange', (duration) => usePlayerStore.setState({ duration }));
engine.on('volumeChange', (volume) => {
  if (volume > 0) usePlayerStore.setState({ volume });
});
bindPlaybackRecovery((error) => usePlayerStore.setState({ error }));
