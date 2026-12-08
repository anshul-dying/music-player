import { Track } from '@mp/player-core';
import { useLibraryStore } from '@/stores/libraryStore';
import { useYouTubeAuthStore } from '@/stores/youtubeAuthStore';
import { apiFetch } from '@/lib/apiClient';
import { getWebLogger } from '@/lib/telemetry';

export interface LoadedPlaylistData {
  title: string;
  description?: string;
  author?: string;
  coverUrl?: string;
  tracks: Track[];
}

export async function loadPlaylistData(
  playlistId: string,
  getPlaylist: (id: string) => Promise<any>,
  fetchLibrary: () => Promise<void>,
  fetchPlaylistTracks: (id: string) => Promise<Track[]>
): Promise<LoadedPlaylistData> {
  // Ensure library is always populated
  await fetchLibrary();

  // 1. Liked Music auto playlist
  if (playlistId === 'liked' || playlistId.startsWith('LM')) {
    const libState = useLibraryStore.getState();
    const ytState = useYouTubeAuthStore.getState();
    const combined = [
      ...libState.likedTracks,
      ...ytState.syncedLikedTracks.filter(
        (yt) => !libState.likedTracks.some((lt) => (lt.videoId || lt.id) === (yt.videoId || yt.id))
      ),
    ];
    return {
      title: 'Liked Music',
      description: 'Auto playlist of tracks you have liked',
      author: 'You',
      coverUrl: combined[0]?.thumbnail || undefined,
      tracks: combined,
    };
  }

  // 2. Direct memory match in syncedPlaylists with tracks
  const syncedMatch = useYouTubeAuthStore.getState().syncedPlaylists.find(
    (p) => p.id === playlistId || p.ytPlaylistId === playlistId
  );
  if (syncedMatch && syncedMatch.tracks && syncedMatch.tracks.length > 0) {
    return {
      title: syncedMatch.title,
      description: syncedMatch.description,
      author: syncedMatch.author || 'You',
      coverUrl: syncedMatch.coverUrl,
      tracks: syncedMatch.tracks,
    };
  }

  // 3. YouTube Music direct browse ID (starts with VL, PL, or RD)
  if (playlistId.startsWith('VL') || playlistId.startsWith('PL') || playlistId.startsWith('RD')) {
    const remote = await getPlaylist(playlistId);
    return {
      title: remote.title,
      description: remote.description,
      author: remote.author,
      coverUrl: remote.coverUrl,
      tracks: remote.tracks,
    };
  }

  // 4. Custom local or synced backend playlist
  let pTracks = await fetchPlaylistTracks(playlistId);
  const meta = useLibraryStore.getState().playlists.find((p) => p.id === playlistId);
  const syncedMeta = useYouTubeAuthStore.getState().syncedPlaylists.find(
    (p) => p.id === playlistId || p.ytPlaylistId === playlistId || (Boolean(meta?.name) && p.title === meta?.name)
  );

  // Find valid YouTube playlist ID (excluding database UUIDs)
  const candidateId = meta?.ytPlaylistId || syncedMeta?.ytPlaylistId || syncedMeta?.id;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidateId || '');
  const ytId = candidateId && !isUuid ? candidateId : null;

  if (pTracks.length === 0 && ytId) {
    try {
      const remote = await getPlaylist(ytId);
      if (remote && remote.tracks && remote.tracks.length > 0) {
        pTracks = remote.tracks;
        // Asynchronously persist tracks to DB for instant subsequent offline loads
        useLibraryStore.getState().addTracksToPlaylist(playlistId, remote.tracks).catch((err) => {
          getWebLogger().warn({ err }, 'Failed to cache tracks in background');
        });
        return {
          title: remote.title || meta?.name || 'Playlist',
          description: remote.description,
          author: remote.author || 'You',
          coverUrl: remote.coverUrl || meta?.coverArt || remote.tracks[0]?.thumbnail,
          tracks: pTracks,
        };
      }
    } catch (fetchErr) {
      getWebLogger().warn({ err: fetchErr }, 'Failed to fetch on-demand tracks for synced playlist');
    }
  }

  if (!meta && pTracks.length === 0) {
    const res = await apiFetch(`/api/playlists/${encodeURIComponent(playlistId)}/public`);
    if (!res.ok) {
      throw new Error('Playlist not found');
    }
    const data = await res.json();
    const sharedTracks: Track[] = Array.isArray(data.tracks)
      ? data.tracks.map((t: any) => ({
          id: t.videoId,
          videoId: t.videoId,
          title: t.title,
          artist: t.artist,
          thumbnail: t.albumArt || '',
          duration: t.durationMs ? Math.round(t.durationMs / 1000) : 0,
        }))
      : [];
    return {
      title: data.playlist?.name || 'Shared Playlist',
      description: data.playlist?.description || undefined,
      author: 'Shared Playlist',
      coverUrl: data.playlist?.coverArt || sharedTracks[0]?.thumbnail,
      tracks: sharedTracks,
    };
  }

  return {
    title: meta?.name || 'Playlist',
    author: 'You',
    coverUrl: meta?.coverArt || pTracks[0]?.thumbnail,
    tracks: pTracks,
  };
}
