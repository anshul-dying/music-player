import { Track } from '@mp/player-core';
import { type StoreSet, type StoreGet } from './types';
import { getSharedEngine } from './engineContext';

export const createQueueSlice = (set: StoreSet, get: StoreGet) => ({
  queue: [] as Track[],

  setQueue: (tracks: Track[], startIndex = 0, autoPlay = true) => {
    let engine = get().engine;
    if (!engine) {
      get().initialize();
      engine = getSharedEngine();
    }
    if (engine) {
      engine.setQueue(tracks, startIndex, autoPlay);
    }
    const current = tracks[startIndex] || null;
    set({
      queue: [...tracks],
      currentIndex: startIndex,
      ...(autoPlay && current ? { currentTrack: current, playbackState: 'playing' as const } : {}),
    });
  },

  addToQueue: (track: Track) => {
    const engine = get().engine;
    if (engine) {
      engine.addToQueue(track);
    } else {
      set({ queue: [...get().queue, track] });
    }
  },

  playNext: (track: Track) => {
    const { queue, currentIndex } = get();
    if (currentIndex < 0 || queue.length === 0) {
      get().addToQueue(track);
      return;
    }
    const upcoming = [...queue];
    upcoming.splice(currentIndex + 1, 0, track);
    get().setQueue(upcoming, currentIndex, false);
  },

  removeFromQueue: (index: number) => {
    const engine = get().engine;
    if (engine) {
      engine.removeFromQueue(index);
    }
  },

  moveQueueItem: (fromIndex: number, toIndex: number) => {
    const engine = get().engine;
    if (engine) {
      engine.moveQueueItem(fromIndex, toIndex);
      return;
    }
    const { queue, currentIndex } = get();
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex >= queue.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const next = [...queue];
    const [item] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, item);
    let nextIdx = currentIndex;
    if (currentIndex === fromIndex) nextIdx = toIndex;
    else if (fromIndex < currentIndex && toIndex >= currentIndex) nextIdx--;
    else if (fromIndex > currentIndex && toIndex <= currentIndex) nextIdx++;
    set({ queue: next, currentIndex: nextIdx });
  },

  clearQueue: () => {
    const engine = get().engine;
    if (engine) {
      engine.clearQueue();
    }
    set({ queue: [], currentTrack: null, currentIndex: -1 });
  },
});
