import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseSearchSuggestions } from '../src/index';

describe('InnerTube Search Suggestions (#98)', () => {
  it('parses text query suggestions and entity suggestions (song, artist, album)', () => {
    const fixture = {
      contents: [
        {
          searchSuggestionsSectionRenderer: {
            contents: [
              {
                searchSuggestionRenderer: {
                  suggestion: { runs: [{ text: 'daft punk' }, { text: ' homework' }] },
                  navigationEndpoint: { searchEndpoint: { query: 'daft punk homework' } },
                },
              },
              {
                musicResponsiveListItemRenderer: {
                  flexColumns: [
                    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: 'Instant Crush' }] } } },
                    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: 'Song · Daft Punk' }] } } },
                  ],
                  thumbnail: { musicThumbnailRenderer: { thumbnail: { thumbnails: [{ url: 'https://i.ytimg.com/vi/a5uQMwRMHcs/hqdefault.jpg' }] } } },
                  navigationEndpoint: { watchEndpoint: { videoId: 'a5uQMwRMHcs' } },
                },
              },
              {
                musicResponsiveListItemRenderer: {
                  flexColumns: [
                    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: 'Daft Punk' }] } } },
                    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: 'Artist' }] } } },
                  ],
                  navigationEndpoint: { browseEndpoint: { browseId: 'UC_daftpunk123' } },
                },
              },
            ],
          },
        },
      ],
    };

    const parsed = parseSearchSuggestions(fixture);
    assert.equal(parsed.length, 3);
    assert.deepEqual(parsed[0], { text: 'daft punk homework', query: 'daft punk homework', type: 'query' });
    assert.equal(parsed[1].type, 'entity');
    assert.equal(parsed[1].videoId, 'a5uQMwRMHcs');
    assert.equal(parsed[1].subtitle, 'Song · Daft Punk');
    assert.equal(parsed[2].route, '/artist/UC_daftpunk123');
  });

  it('returns empty array on malformed or empty payload', () => {
    assert.deepEqual(parseSearchSuggestions(null), []);
    assert.deepEqual(parseSearchSuggestions({ contents: [] }), []);
  });
});
