import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCategorizedSearchResults } from '../src/innertube/categorizedSearchParser';

const text = (t: string, browseId?: string) =>
  browseId ? { text: t, navigationEndpoint: { browseEndpoint: { browseId } } } : { text: t };

function songRow(videoId: string, title: string, subtitleRuns: object[]) {
  return {
    musicResponsiveListItemRenderer: {
      flexColumns: [
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: { runs: [{ text: title, navigationEndpoint: { watchEndpoint: { videoId } } }] },
          },
        },
        { musicResponsiveListItemFlexColumnRenderer: { text: { runs: subtitleRuns } } },
      ],
    },
  };
}

const artistRow = {
  musicResponsiveListItemRenderer: {
    navigationEndpoint: {
      browseEndpoint: {
        browseId: 'UCartist',
        browseEndpointContextSupportedConfigs: {
          browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_ARTIST' },
        },
      },
    },
    flexColumns: [
      { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [text('Arijit Singh')] } } },
      { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [text('Artist'), text(' • '), text('655M monthly audience')] } } },
    ],
  },
};

/** The layout YouTube Music returns for some requests: no shelves, one row per itemSectionRenderer. */
const flatResponse = {
  contents: {
    tabbedSearchResultsRenderer: {
      tabs: [
        {
          tabRenderer: {
            content: {
              sectionListRenderer: {
                contents: [
                  {
                    musicCardShelfRenderer: {
                      thumbnail: { musicThumbnailRenderer: { thumbnail: { thumbnails: [{ url: 'card.jpg', width: 120, height: 120 }] } } },
                      title: { runs: [{ text: 'Kesariya', navigationEndpoint: { watchEndpoint: { videoId: 'vid1' } } }] },
                      subtitle: { runs: [text('Song'), text(' • '), text('Arijit Singh', 'UCartist'), text(' • '), text('4:29')] },
                      contents: [songRow('vid2', 'Kesariya (Dance Mix)', [text('Song'), text(' • '), text('Pritam')])],
                    },
                  },
                  { itemSectionRenderer: { contents: [songRow('vid1', 'Kesariya', [text('Song'), text(' • '), text('Arijit Singh')])] } },
                  { itemSectionRenderer: { contents: [songRow('vid3', 'Channa Mereya', [text('Song'), text(' • '), text('Arijit Singh')])] } },
                  { itemSectionRenderer: { contents: [artistRow] } },
                ],
              },
            },
          },
        },
      ],
    },
  },
};

describe('parseCategorizedSearchResults with the flat layout', () => {
  it('reads one-row item sections and skips rows inside the top card', () => {
    const { songs, artists } = parseCategorizedSearchResults(flatResponse);
    assert.deepEqual(
      songs.map((s) => s.videoId),
      ['vid1', 'vid3'],
    );
    assert.deepEqual(
      artists.map((a) => a.browseId),
      ['UCartist'],
    );
  });

  it('parses the top card subtitle instead of using it whole as the artist', () => {
    const [top] = parseCategorizedSearchResults(flatResponse).songs;
    assert.equal(top.artist, 'Arijit Singh');
    assert.equal(top.artistId, 'UCartist');
    assert.equal(top.duration, 269);
  });

  it('keeps the top card first after the square-art ranking', async () => {
    const { preferOfficialAtvTracks } = await import('../src/innertube/audioFirst');
    const square = [{ url: 'row.jpg', width: 120, height: 120 }];
    const songs = parseCategorizedSearchResults(flatResponse).songs.map((s, i) =>
      i === 0 ? s : { ...s, thumbnails: square },
    );
    assert.equal(preferOfficialAtvTracks(songs)[0].videoId, 'vid1');
  });

  it('strips the type label from row subtitles', () => {
    const songs = parseCategorizedSearchResults(flatResponse).songs;
    assert.equal(songs.find((s) => s.videoId === 'vid3')?.artist, 'Arijit Singh');
  });
});
