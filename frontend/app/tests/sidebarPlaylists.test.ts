import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mergeSidebarPlaylists } from '../src/components/layout/sidebarPlaylists';
import type { Playlist } from '../src/stores/libraryStore';

describe('mergeSidebarPlaylists (#123)', () => {
  it('deduplicates synced YouTube playlists that match persisted ytPlaylistId', () => {
    const persisted: Playlist[] = [
      {
        id: 'uuid-1',
        name: 'LOFI for Studying',
        source: 'youtube',
        ytPlaylistId: 'PL_LOFI_123',
        trackCount: 42,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'uuid-2',
        name: 'Local Mix',
        source: 'local',
        trackCount: 5,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const synced = [
      { id: 'PL_LOFI_123', title: 'LOFI for Studying', trackCount: 42 },
      { id: 'PL_NEW_456', title: 'SynthWave-mix', trackCount: 18 },
    ];

    const merged = mergeSidebarPlaylists(persisted, synced);
    assert.equal(merged.length, 3);
    assert.deepEqual(
      merged.map((p) => p.name),
      ['LOFI for Studying', 'Local Mix', 'SynthWave-mix']
    );
  });

  it('deduplicates duplicate ytPlaylistId entries within persisted and synced lists', () => {
    const persisted: Playlist[] = [
      {
        id: 'uuid-1',
        name: 'Binaural',
        source: 'youtube',
        ytPlaylistId: 'PL_BIN_1',
        trackCount: 10,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'uuid-2',
        name: 'Binaural (dup)',
        source: 'youtube',
        ytPlaylistId: 'PL_BIN_1',
        trackCount: 10,
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    ];
    const synced = [
      { id: 'PL_BIN_1', title: 'Binaural', trackCount: 10 },
      { id: 'PL_EXTRA', title: 'Vapor Drive', trackCount: 7 },
      { id: 'PL_EXTRA', title: 'Vapor Drive', trackCount: 7 },
    ];

    const merged = mergeSidebarPlaylists(persisted, synced);
    assert.equal(merged.length, 2);
    assert.deepEqual(
      merged.map((p) => p.name),
      ['Binaural', 'Vapor Drive']
    );
  });
});
