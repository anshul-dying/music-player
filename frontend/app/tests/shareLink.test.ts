import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlbumShareUrl,
  buildPlaylistShareUrl,
  buildSongShareUrl,
  notifyYouTubePlaylistShare,
} from '../src/lib/shareLink';

describe('shareLink deep-link builders (#117)', () => {
  it('builds clean song deep links with encoded videoId', () => {
    assert.equal(
      buildSongShareUrl('https://ganegan.app/', 'AmwcHJD2uvI'),
      'https://ganegan.app/?v=AmwcHJD2uvI'
    );
  });

  it('builds clean playlist deep links', () => {
    assert.equal(
      buildPlaylistShareUrl('https://ganegan.app', 'PL_123'),
      'https://ganegan.app/playlist/PL_123'
    );
  });

  it('builds clean album deep links', () => {
    assert.equal(
      buildAlbumShareUrl('https://ganegan.app', 'MPREb_abc'),
      'https://ganegan.app/album/MPREb_abc'
    );
  });

  it('notifies user to share YouTube playlists from YouTube', () => {
    let captured: any = null;
    notifyYouTubePlaylistShare((opts) => {
      captured = opts;
    }, 'PL_YT_99');
    assert.equal(captured?.title, 'Share from YouTube');
    assert.ok(captured?.description?.includes('music.youtube.com/playlist?list=PL_YT_99'));
  });
});
