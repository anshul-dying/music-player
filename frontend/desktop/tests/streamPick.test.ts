import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createDashDataUri, generateDashMpd } from '../../../packages/player-core/src/manifest/dashGenerator';
import { decodeManifest, pickStream } from '../src/lib/streamPick';
import { userAgentForStream } from '../src/lib/userAgents';
import { routeForBrowseId } from '../src/stores/nav';

const OPUS = 'https://rr1.googlevideo.com/videoplayback?itag=251&c=VISIONOS&mime=audio%2Fwebm&sig=a&b=1';
const AAC = 'https://rr1.googlevideo.com/videoplayback?itag=140&c=VISIONOS&mime=audio%2Fmp4';

function manifestFor(formats: object[]): string {
  return createDashDataUri(generateDashMpd(formats as never, { durationMs: 200_000 }));
}

describe('pickStream', () => {
  it('reads the real player-core manifest and prefers Opus over a higher-bitrate AAC', () => {
    const src = manifestFor([
      { itag: 140, mimeType: 'audio/mp4; codecs="mp4a.40.2"', bitrate: 200000, url: AAC },
      { itag: 251, mimeType: 'audio/webm; codecs="opus"', bitrate: 150000, url: OPUS },
    ]);
    const picked = pickStream(src);
    assert.equal(picked?.itag, 251);
    assert.equal(picked?.url, OPUS, 'XML escaping (&amp;) must be undone');
  });

  it('falls back to the best non-Opus stream', () => {
    const src = manifestFor([
      { itag: 139, mimeType: 'audio/mp4; codecs="mp4a.40.5"', bitrate: 48000, url: `${AAC}&low=1` },
      { itag: 140, mimeType: 'audio/mp4; codecs="mp4a.40.2"', bitrate: 128000, url: AAC },
    ]);
    assert.equal(pickStream(src)?.itag, 140);
  });

  it('returns null for a SABR-only manifest, which mpv cannot open', () => {
    const src = createDashDataUri(
      generateDashMpd([{ itag: 251, mimeType: 'audio/webm; codecs="opus"', bitrate: 150000 }] as never, {
        isSabr: true,
        is_sabr: true,
        durationMs: 200_000,
      }),
    );
    assert.equal(pickStream(src), null);
  });

  it('passes a plain URL through', () => {
    assert.equal(pickStream(OPUS)?.url, OPUS);
  });

  it('decodes base64 and percent-encoded data URIs', () => {
    assert.equal(decodeManifest(`data:text/plain;base64,${btoa('héllo')}`).length > 0, true);
    assert.equal(decodeManifest('data:application/dash+xml;utf-8,%3CMPD%2F%3E'), '<MPD/>');
  });
});

describe('userAgentForStream', () => {
  it('matches the client named in the c= parameter', () => {
    assert.match(userAgentForStream(OPUS) ?? '', /Macintosh/);
    assert.match(userAgentForStream(OPUS.replace('VISIONOS', 'IOS')) ?? '', /com\.google\.ios\.youtube/);
  });

  it('returns undefined for unknown clients and bad URLs', () => {
    assert.equal(userAgentForStream(OPUS.replace('VISIONOS', 'SOMETHING_NEW')), undefined);
    assert.equal(userAgentForStream('not a url'), undefined);
  });
});

describe('routeForBrowseId', () => {
  it('maps YouTube Music browse ids to pages', () => {
    assert.deepEqual(routeForBrowseId('UCabc'), { name: 'artist', id: 'UCabc' });
    assert.deepEqual(routeForBrowseId('MPREb_abc'), { name: 'album', id: 'MPREb_abc' });
    assert.deepEqual(routeForBrowseId('VLPLabc'), { name: 'playlist', id: 'VLPLabc' });
    assert.equal(routeForBrowseId('FEmusic_home'), null);
  });
});
