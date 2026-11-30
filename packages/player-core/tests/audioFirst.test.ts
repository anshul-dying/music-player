import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  findSponsorSkipTarget,
  preferOfficialAtvTracks,
  scoreAtvPreference,
  type SponsorSegment,
  type Track,
} from '../src/index';

describe('Audio-First ATV Preference & SponsorBlock (#101)', () => {
  it('scores official ATV and square album art higher than music videos', () => {
    const atvScore = scoreAtvPreference(
      {
        title: 'Blinding Lights',
        artist: 'The Weeknd - Topic',
        thumbnails: [{ url: 'https://lh3.googleusercontent.com/x', width: 544, height: 544 }],
      },
      'MUSIC_VIDEO_TYPE_ATV'
    );
    const mvScore = scoreAtvPreference(
      {
        title: 'Blinding Lights (Official Music Video)',
        artist: 'The Weeknd',
        thumbnails: [{ url: 'https://i.ytimg.com/vi/x/hqdefault.jpg', width: 480, height: 360 }],
      },
      'MUSIC_VIDEO_TYPE_OMV'
    );
    assert.ok(atvScore > mvScore);
  });

  it('reorders tracks to prefer clean square-art audio over Official Music Videos', () => {
    const mv: Track = {
      id: 'mv1',
      videoId: 'mv1',
      title: 'Nightcall (Official Video)',
      artist: 'Kavinsky',
      duration: 258,
      thumbnail: '',
      thumbnails: [{ url: 'https://i.ytimg.com/1.jpg', width: 480, height: 360 }],
    };
    const audio: Track = {
      id: 'atv1',
      videoId: 'atv1',
      title: 'Nightcall',
      artist: 'Kavinsky',
      duration: 258,
      thumbnail: '',
      thumbnails: [{ url: 'https://lh3.googleusercontent.com/2.jpg', width: 544, height: 544 }],
    };
    const ranked = preferOfficialAtvTracks([mv, audio]);
    assert.equal(ranked[0].id, 'atv1');
  });

  it('detects SponsorBlock segment skip boundaries accurately', () => {
    const segments: SponsorSegment[] = [
      { uuid: 's1', category: 'intro', start: 0, end: 18.5 },
      { uuid: 's2', category: 'music_offtopic', start: 195, end: 225 },
    ];
    assert.equal(findSponsorSkipTarget(segments, 5), 18.5);
    assert.equal(findSponsorSkipTarget(segments, 18.2), null); // within 0.5s tail tolerance
    assert.equal(findSponsorSkipTarget(segments, 60), null);
    assert.equal(findSponsorSkipTarget(segments, 200), 225);
  });
});
