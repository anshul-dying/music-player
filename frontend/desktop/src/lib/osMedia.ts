import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { Track } from '@mp/player-core/native';

export function syncOsMediaMetadata(track: Track | null): void {
  if (!track) return;
  void invoke('media_set_metadata', {
    title: track.title,
    artist: track.artist,
    album: track.album ?? null,
    coverUrl: track.thumbnail || null,
    durationSecs: track.duration > 0 ? track.duration : null,
  }).catch(() => {});
}

export function syncOsMediaDuration(durationSecs: number): void {
  if (!(durationSecs > 0)) return;
  void invoke('media_set_duration', { durationSecs }).catch(() => {});
}

export function syncOsMediaPlayback(isPlaying: boolean, positionSecs?: number): void {
  void invoke('media_set_playback', {
    isPlaying,
    positionSecs: typeof positionSecs === 'number' ? positionSecs : null,
  }).catch(() => {});
}

export interface OsMediaHandlers {
  onPlay: () => void;
  onPause: () => void;
  onToggle: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onStop: () => void;
  onSeek: (seconds: number) => void;
}

export function bindOsMediaListeners(handlers: OsMediaHandlers): () => void {
  const unlisteners: UnlistenFn[] = [];
  let active = true;

  const sub = async () => {
    try {
      const fns = await Promise.all([
        listen('media:play', () => handlers.onPlay()),
        listen('media:pause', () => handlers.onPause()),
        listen('media:toggle', () => handlers.onToggle()),
        listen('media:next', () => handlers.onNext()),
        listen('media:previous', () => handlers.onPrevious()),
        listen('media:stop', () => handlers.onStop()),
        listen<number>('media:seek', (e) => handlers.onSeek(e.payload)),
      ]);
      if (!active) fns.forEach((fn) => fn());
      else unlisteners.push(...fns);
    } catch {
      // Non-Tauri environment (e.g. unit tests)
    }
  };
  void sub();

  return () => {
    active = false;
    unlisteners.forEach((fn) => fn());
  };
}
