import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { partitionLibraryPlaylists } from '../src/app/library/components/libraryPlaylists';
import type { Playlist } from '../src/stores/libraryStore';

describe('partitionLibraryPlaylists', () => {
  it('separates local playlists from persisted YouTube playlists and deduplicates syncedPlaylists', () => {
    const playlists: Playlist[] = [
      {
        id: 'uuid-yt-1',
        name: 'Binaural',
        source: 'youtube',
        ytPlaylistId: 'PL_BIN_1',
        trackCount: 12,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'uuid-local-1',
        name: 'My Local Mix',
        source: 'local',
        trackCount: 4,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const synced = [
      { id: 'PL_BIN_1', title: 'Binaural', trackCount: 12 },
      { id: 'PL_SYNC_2', title: '2025 Recap', trackCount: 30 },
    ];

    const { localPlaylists, youtubePlaylists } = partitionLibraryPlaylists(playlists, synced);
    assert.equal(localPlaylists.length, 1);
    assert.equal(localPlaylists[0].name, 'My Local Mix');
    assert.equal(youtubePlaylists.length, 2);
    assert.deepEqual(
      youtubePlaylists.map((p) => p.name),
      ['Binaural', '2025 Recap']
    );
  });

  it('reports 0 local playlists when all persisted playlists have source youtube', () => {
    const playlists: Playlist[] = [
      {
        id: 'uuid-yt-1',
        name: 'LOFI for Studying',
        source: 'youtube',
        ytPlaylistId: 'PL_LOFI',
        trackCount: 50,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const synced = [{ id: 'PL_LOFI', title: 'LOFI for Studying', trackCount: 50 }];

    const { localPlaylists, youtubePlaylists } = partitionLibraryPlaylists(playlists, synced);
    assert.equal(localPlaylists.length, 0);
    assert.equal(youtubePlaylists.length, 1);
  });
});
