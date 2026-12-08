import type { Playlist } from '@/stores/libraryStore';

export interface SyncedPlaylistLike {
  id: string;
  title?: string;
  name?: string;
  trackCount?: number;
}

/**
 * Merges persisted library playlists with extension-synced YouTube playlists,
 * deduplicating by both internal `id` and `ytPlaylistId`.
 */
export function mergeSidebarPlaylists(
  playlists: Playlist[],
  syncedPlaylists: SyncedPlaylistLike[]
): Playlist[] {
  const seenIds = new Set<string>();
  const seenYtIds = new Set<string>();
  const result: Playlist[] = [];

  for (const p of playlists) {
    if (seenIds.has(p.id)) continue;
    if (p.ytPlaylistId && seenYtIds.has(p.ytPlaylistId)) continue;
    seenIds.add(p.id);
    if (p.ytPlaylistId) seenYtIds.add(p.ytPlaylistId);
    result.push(p);
  }

  for (const sp of syncedPlaylists) {
    if (!sp.id || seenIds.has(sp.id) || seenYtIds.has(sp.id)) continue;
    seenIds.add(sp.id);
    seenYtIds.add(sp.id);
    result.push({
      id: sp.id,
      name: sp.title || sp.name || 'YouTube Playlist',
      source: 'youtube',
      trackCount: sp.trackCount || 0,
      createdAt: new Date().toISOString(),
    });
  }

  return result;
}
