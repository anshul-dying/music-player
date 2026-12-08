import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlaylistHeader } from '../src/app/playlist/components/PlaylistHeader';
import { DeletePlaylistDialog } from '../src/components/DeletePlaylistDialog';

describe('Delete Playlist UI (#118)', () => {
  it('creates a valid DeletePlaylistDialog React element', () => {
    const el = React.createElement(DeletePlaylistDialog, {
      playlist: { id: 'pl-1', name: 'Road Trip' },
      open: true,
      onOpenChange: () => {},
      onDeleted: () => {},
    });
    assert.ok(React.isValidElement(el));
    assert.equal(el.props.playlist?.name, 'Road Trip');
  });

  it('renders Delete playlist button in PlaylistHeader when onDelete is provided even if empty', () => {
    const html = renderToStaticMarkup(
      React.createElement(PlaylistHeader, {
        title: 'Empty Local Mix',
        isLikedPlaylist: false,
        trackCount: 0,
        isThisPlaylistPlaying: false,
        onPlayAll: () => {},
        onDelete: () => {},
      })
    );
    assert.ok(html.includes('aria-label="Delete playlist"'));
  });

  it('omits Delete playlist button when onDelete is undefined', () => {
    const html = renderToStaticMarkup(
      React.createElement(PlaylistHeader, {
        title: 'YouTube Mix',
        isLikedPlaylist: false,
        trackCount: 5,
        isThisPlaylistPlaying: false,
        onPlayAll: () => {},
      })
    );
    assert.ok(!html.includes('aria-label="Delete playlist"'));
  });
});
