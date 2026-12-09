import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { CLIENT_WALK_PRIORITY, InnerTubeClient, VerdictCache, executeClientWalk, streamResultCache } from '../src/index';

const directAudio = {
  playabilityStatus: { status: 'OK' },
  streamingData: {
    adaptiveFormats: [
      { itag: 251, mimeType: 'audio/webm; codecs="opus"', bitrate: 160000, url: 'https://googlevideo.com/videoplayback?itag=251' },
    ],
  },
};

const sabrOnly = {
  playabilityStatus: { status: 'OK' },
  streamingData: {
    serverAbrStreamingUrl: 'https://googlevideo.com/videoplayback?serverabr=1',
    adaptiveFormats: [{ itag: 251, mimeType: 'audio/webm; codecs="opus"', bitrate: 160000 }],
  },
};

function recordingClient(calls: string[]) {
  return new InnerTubeClient({
    networkAdapter: {
      name: 'mock',
      fetch: async () => new Response('{}'),
      postJson: async <T>(_url: string, body: any): Promise<T> => {
        const name = String(body.context?.client?.clientName ?? '');
        if (!name) return {} as T;
        calls.push(name);
        return (name === 'WEB_REMIX' ? sabrOnly : directAudio) as T;
      },
    },
  });
}

describe('VerdictCache client priority', () => {
  it('defaults to CLIENT_WALK_PRIORITY', () => {
    assert.deepEqual(new VerdictCache().getActiveClients(), [...CLIENT_WALK_PRIORITY]);
  });

  it('walks only the given clients, in the given order', () => {
    const cache = new VerdictCache(['VISIONOS', 'ANDROID_MUSIC']);
    assert.deepEqual(cache.getActiveClients(), ['VISIONOS', 'ANDROID_MUSIC']);
    cache.bench('VISIONOS', 'test');
    assert.deepEqual(cache.getActiveClients(), ['ANDROID_MUSIC']);
  });

  it('falls back to the default order when given an empty list', () => {
    assert.deepEqual(new VerdictCache([]).getPriority(), CLIENT_WALK_PRIORITY);
  });

  it('never asks a client outside the custom priority, even after benching', async () => {
    streamResultCache.clear();
    const calls: string[] = [];
    const cache = new VerdictCache(['VISIONOS']);
    cache.bench('VISIONOS', 'stale bench');

    const result = await executeClientWalk('priority_vid', recordingClient(calls), cache);

    assert.equal(result.client, 'VISIONOS');
    assert.equal(result.isSabr, false);
    assert.equal(calls.includes('WEB_REMIX'), false);
  });
});
