import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { Track } from '@mp/player-core/native';
import { isSongTwin, mergeTwin, searchQueryFor } from '../src/lib/songTwin';

const video: Track = {
  id: 'rOUuGvJkBrQ',
  videoId: 'rOUuGvJkBrQ',
  title: 'Tum Ho Toh (Movie: Saiyaara)',
  artist: 'Vishal Mishra, Hansika Pareek & Raj Shekhar',
  duration: 198,
  thumbnail: 'video.jpg',
  album: 'Saiyaara',
};

const song = (overrides: Partial<Track>): Track => ({
  id: 'N7jDUBRVQVA',
  videoId: 'N7jDUBRVQVA',
  title: 'Tum Ho Toh (Movie: Saiyaara)',
  artist: 'Vishal Mishra, Raj Shekhar & Hansika Pareek',
  duration: 0,
  thumbnail: 'song.jpg',
  ...overrides,
});

describe('isSongTwin', () => {
  it('matches the Song upload of a music video, artists in any order', () => {
    assert.equal(isSongTwin(video, song({})), true);
  });

  it('rejects the same upload, other titles and other artists', () => {
    assert.equal(isSongTwin(video, song({ videoId: video.videoId })), false);
    assert.equal(isSongTwin(video, song({ title: 'Tum Ho Toh (Reprise)' })), false);
    assert.equal(isSongTwin(video, song({ artist: 'Arijit Singh' })), false);
  });

  it('accepts a different length, since a music video is often an edit of the song', () => {
    assert.equal(isSongTwin(video, song({ duration: 318 })), true);
  });

  it('ignores case, accents and punctuation in titles', () => {
    assert.equal(isSongTwin(video, song({ title: 'tum ho toh movie saiyaara', duration: 199 })), true);
    assert.equal(
      isSongTwin({ ...video, title: 'Café' }, song({ title: 'Cafe' })),
      true,
    );
  });
});

describe('searchQueryFor and mergeTwin', () => {
  it('searches by title and first artist', () => {
    assert.equal(searchQueryFor(video), 'Tum Ho Toh (Movie: Saiyaara) Vishal Mishra');
  });

  it('plays the twin but keeps what the original knew', () => {
    const merged = mergeTwin(video, song({}));
    assert.equal(merged.videoId, 'N7jDUBRVQVA');
    assert.equal(merged.album, 'Saiyaara');
    assert.equal(merged.thumbnail, 'video.jpg');
    assert.equal(merged.duration, 0, 'unknown until mpv reports it, not the video length');
    assert.equal(mergeTwin(video, song({ duration: 318 })).duration, 318);
  });
});
