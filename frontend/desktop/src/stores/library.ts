import { create } from 'zustand';
import type { Track } from '@mp/player-core/native';
import { apiDelete, apiFetch, apiPost, apiPut } from '../lib/apiClient';
import { engine } from '../lib/engine';
import { useAuthStore } from './auth';

export interface CloudPlaylist {
  id: string;
  name: string;
  source: 'local' | 'spotify' | 'youtube';
  ytPlaylistId?: string | null;
  trackCount: number;
  coverArt?: string | null;
  description?: string | null;
  createdAt: string;
}

export interface HistoryItem {
  id: string;
  videoId: string;
  playedAt: string;
  msPlayed: number;
  title?: string;
  artist?: string;
  albumArt?: string | null;
  durationSec?: number;
}

const GUEST_LIKES_KEY = 'ganegan-desktop-guest-likes';
const PINNED_KEY = 'ganegan-desktop-pinned-playlists';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function rowToTrack(r: {
  videoId: string;
  title?: string | null;
  artist?: string | null;
  albumArt?: string | null;
  durationSec?: number | null;
}): Track {
  return {
    id: r.videoId,
    videoId: r.videoId,
    title: r.title || 'Unknown Title',
    artist: r.artist || 'Unknown Artist',
    thumbnail: r.albumArt || '',
    duration: r.durationSec ?? 0,
  };
}

interface LibraryState {
  likedTracks: Track[];
  playlists: CloudPlaylist[];
  history: HistoryItem[];
  pinnedIds: string[];
  isLoading: boolean;

  loadLibrary: () => Promise<void>;
  isLiked: (videoId?: string) => boolean;
  toggleLike: (track: Track) => Promise<boolean>;
  createPlaylist: (name: string) => Promise<CloudPlaylist | null>;
  deletePlaylist: (id: string) => Promise<boolean>;
  togglePin: (id: string) => void;
  fetchPlaylistTracks: (id: string) => Promise<{ playlist: CloudPlaylist; tracks: Track[] } | null>;
  addTrackToPlaylist: (playlistId: string, track: Track) => Promise<boolean>;
  removeTrackFromPlaylist: (playlistId: string, videoId: string) => Promise<boolean>;
  recordHistory: (track: Track, msPlayed: number) => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  likedTracks: readJson<Track[]>(GUEST_LIKES_KEY, []),
  playlists: [],
  history: [],
  pinnedIds: readJson<string[]>(PINNED_KEY, []),
  isLoading: false,

  loadLibrary: async () => {
    const isAuth = useAuthStore.getState().isAuthenticated;
    if (!isAuth) {
      set({
        likedTracks: readJson<Track[]>(GUEST_LIKES_KEY, []),
        playlists: [],
        history: [],
      });
      return;
    }

    set({ isLoading: true });
    try {
      const [likesRes, playlistsRes, historyRes] = await Promise.all([
        apiFetch<{ likes: Array<{ videoId: string; title: string; artist: string; albumArt: string | null }> }>('/api/likes'),
        apiFetch<{ playlists: CloudPlaylist[] }>('/api/playlists'),
        apiFetch<{ history: HistoryItem[] }>('/api/history').catch(() => ({ history: [] })),
      ]);
      const seenIds = new Set<string>();
      const seenYtIds = new Set<string>();
      const dedupedPlaylists: CloudPlaylist[] = [];
      for (const p of playlistsRes.playlists) {
        if (seenIds.has(p.id)) continue;
        if (p.ytPlaylistId && seenYtIds.has(p.ytPlaylistId)) continue;
        seenIds.add(p.id);
        if (p.ytPlaylistId) seenYtIds.add(p.ytPlaylistId);
        dedupedPlaylists.push(p);
      }

      set({
        likedTracks: likesRes.likes.map(rowToTrack),
        playlists: dedupedPlaylists,
        history: historyRes.history,
      });
    } catch {
      // Keep existing state on transient error
    } finally {
      set({ isLoading: false });
    }
  },

  isLiked: (videoId) => {
    if (!videoId) return false;
    return get().likedTracks.some((t) => t.videoId === videoId || t.id === videoId);
  },

  toggleLike: async (track) => {
    const vid = track.videoId || track.id;
    const currentlyLiked = get().isLiked(vid);
    const nextLiked = !currentlyLiked;
    const prev = get().likedTracks;

    const updated = nextLiked
      ? [track, ...prev.filter((t) => t.videoId !== vid)]
      : prev.filter((t) => t.videoId !== vid);
    set({ likedTracks: updated });

    if (!useAuthStore.getState().isAuthenticated) {
      localStorage.setItem(GUEST_LIKES_KEY, JSON.stringify(updated));
      return nextLiked;
    }

    try {
      if (nextLiked) {
        await apiPut(`/api/likes/${encodeURIComponent(vid)}`, {
          title: track.title,
          artist: track.artist,
          albumArt: track.thumbnail || null,
        });
      } else {
        await apiDelete(`/api/likes/${encodeURIComponent(vid)}`);
      }
      return nextLiked;
    } catch {
      set({ likedTracks: prev });
      return currentlyLiked;
    }
  },

  createPlaylist: async (name) => {
    const res = await apiPost<{ playlist: CloudPlaylist }>('/api/playlists', { name });
    const created = { ...res.playlist, trackCount: res.playlist.trackCount ?? 0 };
    set((s) => ({ playlists: [created, ...s.playlists] }));
    return created;
  },

  deletePlaylist: async (id) => {
    await apiDelete(`/api/playlists/${encodeURIComponent(id)}`);
    set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) }));
    return true;
  },

  togglePin: (id) => {
    const curr = get().pinnedIds;
    const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
    localStorage.setItem(PINNED_KEY, JSON.stringify(next));
    set({ pinnedIds: next });
  },

  fetchPlaylistTracks: async (id) => {
    const res = await apiFetch<{
      playlist: CloudPlaylist;
      tracks: Array<{ videoId: string; title: string; artist: string; albumArt: string | null; durationSec: number }>;
    }>(`/api/playlists/${encodeURIComponent(id)}/tracks`);
    let tracks = res.tracks.map(rowToTrack);
    if (tracks.length === 0 && res.playlist.ytPlaylistId) {
      try {
        const yt = await engine.getPlaylist(res.playlist.ytPlaylistId);
        tracks = yt.tracks;
      } catch {
        // fallback to empty if YTM browse fails
      }
    }
    return { playlist: res.playlist, tracks };
  },

  addTrackToPlaylist: async (playlistId, track) => {
    await apiPost(`/api/playlists/${encodeURIComponent(playlistId)}/tracks`, {
      tracks: [
        {
          videoId: track.videoId || track.id,
          title: track.title,
          artist: track.artist,
          albumArt: track.thumbnail || null,
          durationMs: Math.max(0, Math.round((track.duration || 0) * 1000)),
        },
      ],
    });
    set((s) => ({
      playlists: s.playlists.map((p) =>
        p.id === playlistId ? { ...p, trackCount: (p.trackCount ?? 0) + 1 } : p
      ),
    }));
    return true;
  },

  removeTrackFromPlaylist: async (playlistId, videoId) => {
    await apiDelete(`/api/playlists/${encodeURIComponent(playlistId)}/tracks/${encodeURIComponent(videoId)}`);
    set((s) => ({
      playlists: s.playlists.map((p) =>
        p.id === playlistId ? { ...p, trackCount: Math.max(0, (p.trackCount ?? 1) - 1) } : p
      ),
    }));
    return true;
  },

  recordHistory: async (track, msPlayed) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    try {
      await apiPost('/api/history', {
        videoId: track.videoId || track.id,
        msPlayed: Math.max(0, Math.round(msPlayed)),
        title: track.title,
        artist: track.artist,
        albumArt: track.thumbnail || null,
        durationSec: Math.max(0, Math.round(track.duration || 0)),
      });
    } catch {
      // Non-critical telemetry
    }
  },
}));
