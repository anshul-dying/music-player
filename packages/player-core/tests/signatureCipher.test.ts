import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  decipherAudioFormats,
  resetSignaturePlayerCache,
  type DecipherPlayerLike,
} from '../src/innertube/signatureCipher';
import { NativeHttpAdapter } from '../src/adapters/network';
import type { AudioFormat } from '../src/types';

afterEach(() => {
  resetSignaturePlayerCache();
});

describe('decipherAudioFormats', () => {
  it('returns formats untouched when audio formats already have direct URLs', async () => {
    const formats: AudioFormat[] = [
      { itag: 251, mimeType: 'audio/webm; codecs="opus"', bitrate: 160000, url: 'https://rr1.googlevideo.com/direct' },
    ];
    let decipherCalled = false;
    const playerOverride: DecipherPlayerLike = {
      decipher: async () => {
        decipherCalled = true;
        return 'https://rr1.googlevideo.com/deciphered';
      },
    };

    const result = await decipherAudioFormats(formats, new NativeHttpAdapter(), { playerOverride });
    assert.equal(decipherCalled, false);
    assert.equal(result[0].url, 'https://rr1.googlevideo.com/direct');
  });

  it('deciphers signatureCipher audio formats into direct https URLs', async () => {
    const formats: AudioFormat[] = [
      {
        itag: 18,
        mimeType: 'video/mp4; codecs="avc1.42001E, mp4a.40.2"',
        bitrate: 126932,
        signatureCipher: 's=video&sp=sig&url=https%3A%2F%2Frr1.googlevideo.com%2Fvideoplayback%3Fitag%3D18',
      },
      {
        itag: 251,
        mimeType: 'audio/webm; codecs="opus"',
        bitrate: 160000,
        signatureCipher: 's=abc&sp=sig&url=https%3A%2F%2Frr1.googlevideo.com%2Fvideoplayback%3Fitag%3D251',
      },
    ];

    const playerOverride: DecipherPlayerLike = {
      signature_timestamp: 20155,
      decipher: async (_url, cipher) => {
        assert.ok(cipher?.includes('itag%3D251'));
        return 'https://rr1.googlevideo.com/videoplayback?itag=251&sig=deciphered';
      },
    };

    const result = await decipherAudioFormats(formats, new NativeHttpAdapter(), { playerOverride });
    assert.equal(result[0].url, undefined);
    assert.equal(result[1].url, 'https://rr1.googlevideo.com/videoplayback?itag=251&sig=deciphered');
  });
});
