import { create } from 'zustand';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { ImportStatus } from '@mp/api-contract';
import { apiFetch, apiPost } from '../lib/apiClient';
import { useLibraryStore } from './library';

export interface SpotifyPlaylistItem {
  id: string;
  name: string;
  trackCount: number;
}

interface SpotifyImportState {
  configured: boolean;
  connected: boolean;
  playlists: SpotifyPlaylistItem[];
  activeJob: ImportStatus | null;
  isLoading: boolean;
  error: string | null;

  checkStatus: () => Promise<void>;
  connectSpotify: () => Promise<void>;
  disconnectSpotify: () => Promise<void>;
  loadSpotifyPlaylists: () => Promise<void>;
  startImport: (payload: { kind: 'liked_songs' | 'playlists'; playlistIds?: string[]; playlistUrl?: string }) => Promise<void>;
  clearJob: () => void;
}

export const useSpotifyImportStore = create<SpotifyImportState>((set, get) => ({
  configured: false,
  connected: false,
  playlists: [],
  activeJob: null,
  isLoading: false,
  error: null,

  checkStatus: async () => {
    try {
      const res = await apiFetch<{ configured: boolean; connected: boolean }>('/api/auth/spotify/status');
      set({ configured: res.configured, connected: res.connected, error: null });
      if (res.connected) {
        void get().loadSpotifyPlaylists();
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Could not check Spotify status.' });
    }
  },

  connectSpotify: async () => {
    set({ isLoading: true, error: null });
    try {
      const { authorizeUrl } = await apiFetch<{ authorizeUrl: string }>('/api/auth/spotify/start?mode=json');
      await openUrl(authorizeUrl);

      const deadline = Date.now() + 120_000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 2000));
        const status = await apiFetch<{ configured: boolean; connected: boolean }>('/api/auth/spotify/status');
        if (status.connected) {
          set({ configured: status.configured, connected: true, isLoading: false });
          await get().loadSpotifyPlaylists();
          return;
        }
      }
      set({ isLoading: false, error: 'Spotify authorization timed out.' });
    } catch (err) {
      set({ isLoading: false, error: err instanceof Error ? err.message : 'Spotify connection failed.' });
    }
  },

  disconnectSpotify: async () => {
    await apiPost('/api/auth/spotify/disconnect');
    set({ connected: false, playlists: [] });
  },

  loadSpotifyPlaylists: async () => {
    try {
      const res = await apiFetch<{ playlists: SpotifyPlaylistItem[] }>('/api/import/spotify/playlists');
      set({ playlists: res.playlists });
    } catch {
      // ignore if not connected
    }
  },

  startImport: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const { job } = await apiPost<{ job: ImportStatus }>('/api/import/spotify', payload);
      set({ activeJob: job });

      let current = job;
      while (current.status === 'queued' || current.status === 'running') {
        await new Promise((r) => setTimeout(r, 1500));
        const poll = await apiFetch<{ job: ImportStatus }>(`/api/import/${encodeURIComponent(current.id)}`);
        current = poll.job;
        set({ activeJob: current });
      }
      if (current.status === 'done') {
        await useLibraryStore.getState().loadLibrary();
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Import failed.' });
    } finally {
      set({ isLoading: false });
    }
  },

  clearJob: () => set({ activeJob: null, error: null }),
}));
