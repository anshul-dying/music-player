import { create } from 'zustand';
import type { Track } from '@mp/player-core/native';

interface ModalState {
  createPlaylistOpen: boolean;
  addToPlaylistTrack: Track | null;
  spotifyImportOpen: boolean;
  playbackOptionsOpen: boolean;
  nowPlayingOpen: boolean;
  nowPlayingTab: 'upNext' | 'lyrics' | 'related';

  setCreatePlaylistOpen: (open: boolean) => void;
  setAddToPlaylistTrack: (track: Track | null) => void;
  setSpotifyImportOpen: (open: boolean) => void;
  setPlaybackOptionsOpen: (open: boolean) => void;
  openNowPlaying: (tab?: 'upNext' | 'lyrics' | 'related') => void;
  closeNowPlaying: () => void;
  setNowPlayingTab: (tab: 'upNext' | 'lyrics' | 'related') => void;
}

export const useModalStore = create<ModalState>((set) => ({
  createPlaylistOpen: false,
  addToPlaylistTrack: null,
  spotifyImportOpen: false,
  playbackOptionsOpen: false,
  nowPlayingOpen: false,
  nowPlayingTab: 'lyrics',

  setCreatePlaylistOpen: (createPlaylistOpen) => set({ createPlaylistOpen }),
  setAddToPlaylistTrack: (addToPlaylistTrack) => set({ addToPlaylistTrack }),
  setSpotifyImportOpen: (spotifyImportOpen) => set({ spotifyImportOpen }),
  setPlaybackOptionsOpen: (playbackOptionsOpen) => set({ playbackOptionsOpen }),
  openNowPlaying: (tab) =>
    set((s) => ({ nowPlayingOpen: true, nowPlayingTab: tab ?? s.nowPlayingTab })),
  closeNowPlaying: () => set({ nowPlayingOpen: false }),
  setNowPlayingTab: (nowPlayingTab) => set({ nowPlayingTab }),
}));
