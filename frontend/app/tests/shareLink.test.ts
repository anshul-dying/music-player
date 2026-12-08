import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlbumShareUrl,
  buildPlaylistShareUrl,
  buildSongShareUrl,
  buildYouTubePlaylistShareUrl,
  shareYouTubePlaylist,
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

  it('builds music.youtube.com playlist URLs and strips VL prefix', () => {
    assert.equal(
      buildYouTubePlaylistShareUrl('VLPL_YT_99'),
      'https://music.youtube.com/playlist?list=PL_YT_99'
    );
    assert.equal(
      buildYouTubePlaylistShareUrl('PL_RAW_1'),
      'https://music.youtube.com/playlist?list=PL_RAW_1'
    );
  });

  it('notifies user to share from YouTube when ytPlaylistId is missing', () => {
    let captured: any = null;
    shareYouTubePlaylist({
      title: 'My YT Mix',
      toast: (opts) => {
        captured = opts;
      },
    });
    assert.equal(captured?.title, 'Share from YouTube');
  });
});
