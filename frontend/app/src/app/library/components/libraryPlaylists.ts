import type { Playlist } from '@/stores/libraryStore';

export interface LibraryYouTubePlaylist {
  id: string;
  name: string;
  ytPlaylistId?: string;
  coverArt?: string;
  trackCount?: number;
  browseId?: string;
}

export interface PartitionedLibraryPlaylists {
  localPlaylists: Playlist[];
  youtubePlaylists: LibraryYouTubePlaylist[];
}

/**
 * Splits persisted `playlists` into true local playlists (`source !== 'youtube'`)
 * and deduplicated YouTube playlists (persisted `source === 'youtube'` merged with
 * extension-synced `syncedPlaylists` by `id` and `ytPlaylistId`).
 */
export function partitionLibraryPlaylists(
  playlists: Playlist[],
  syncedPlaylists: any[]
): PartitionedLibraryPlaylists {
  const localPlaylists: Playlist[] = [];
  const youtubePlaylists: LibraryYouTubePlaylist[] = [];
  const seenIds = new Set<string>();
  const seenYtIds = new Set<string>();

  for (const p of playlists) {
    if (p.source !== 'youtube') {
      localPlaylists.push(p);
      continue;
    }
    if (seenIds.has(p.id)) continue;
    if (p.ytPlaylistId && seenYtIds.has(p.ytPlaylistId)) continue;
    seenIds.add(p.id);
    if (p.ytPlaylistId) seenYtIds.add(p.ytPlaylistId);
    youtubePlaylists.push({
      id: p.id,
      name: p.name,
      ytPlaylistId: p.ytPlaylistId,
      coverArt: p.coverArt,
      trackCount: p.trackCount,
    });
  }

  for (const sp of syncedPlaylists) {
    const spId = sp?.id || sp?.playlistId;
    if (spId && (seenIds.has(spId) || seenYtIds.has(spId))) continue;
    if (spId) {
      seenIds.add(spId);
      seenYtIds.add(spId);
    }
    youtubePlaylists.push({
      id: spId || sp?.browseId || '',
      name: sp?.title || sp?.name || 'YouTube Playlist',
      ytPlaylistId: spId || sp?.browseId,
      coverArt: sp?.coverUrl,
      trackCount: sp?.trackCount,
      browseId: sp?.browseId,
    });
  }

  return { localPlaylists, youtubePlaylists };
}
