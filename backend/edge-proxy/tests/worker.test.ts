import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest, parseStreamTarget } from '../src/index';

describe('parseStreamTarget', () => {
  it('accepts https googlevideo.com subdomains', () => {
    const parsed = parseStreamTarget('https://rr3---sn-gwpa-qxaz.googlevideo.com/videoplayback?itag=251');
    assert.ok(parsed);
    assert.equal(parsed?.hostname, 'rr3---sn-gwpa-qxaz.googlevideo.com');
  });

  it('rejects non-googlevideo or non-https URLs to prevent SSRF', () => {
    assert.equal(parseStreamTarget('http://127.0.0.1/secret'), null);
    assert.equal(parseStreamTarget('https://169.254.169.254/latest/meta-data/'), null);
    assert.equal(parseStreamTarget('https://evil.com/googlevideo.com'), null);
    assert.equal(parseStreamTarget('https://user:pass@rr1.googlevideo.com/videoplayback'), null);
    assert.equal(parseStreamTarget('https://rr1.googlevideo.com:8443/videoplayback'), null);
  });
});

describe('Cloudflare Worker handleRequest', () => {
  it('handles OPTIONS preflight with CORS headers', async () => {
    const res = await handleRequest(new Request('https://worker.example/youtubei/v1/player', { method: 'OPTIONS' }));
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
    assert.ok(res.headers.get('Access-Control-Expose-Headers')?.includes('Content-Range'));
  });

  it('returns healthcheck on GET /', async () => {
    const res = await handleRequest(new Request('https://worker.example/', { method: 'GET' }));
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
  });

  it('rejects forbidden stream targets with 403', async () => {
    const res = await handleRequest(
      new Request('https://worker.example/?url=https%3A%2F%2F169.254.169.254%2Flatest', { method: 'GET' })
    );
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  });

  it('proxies googlevideo.com stream with Range header and CORS headers', async () => {
    let forwardedUrl = '';
    let forwardedRange: string | null = null;

    const mockFetch: typeof fetch = async (input, init) => {
      forwardedUrl = String(input);
      forwardedRange = new Headers(init?.headers).get('Range');
      return new Response('audio-bytes', {
        status: 206,
        headers: {
          'Content-Type': 'audio/webm',
          'Content-Range': 'bytes 0-10/100',
          'Accept-Ranges': 'bytes',
        },
      });
    };

    const target = 'https://rr1---sn-test.googlevideo.com/videoplayback?itag=251';
    const res = await handleRequest(
      new Request(`https://worker.example/?url=${encodeURIComponent(target)}`, {
        method: 'GET',
        headers: { Range: 'bytes=0-10' },
      }),
      mockFetch
    );

    assert.equal(res.status, 206);
    assert.equal(forwardedUrl, target);
    assert.equal(forwardedRange, 'bytes=0-10');
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
    assert.equal(res.headers.get('Content-Range'), 'bytes 0-10/100');
    assert.equal(await res.text(), 'audio-bytes');
  });

  it('proxies POST /youtubei/v1/player to music.youtube.com with Origin/Referer', async () => {
    let forwardedUrl = '';
    let forwardedOrigin: string | null = null;
    let forwardedBody = '';

    const mockFetch: typeof fetch = async (input, init) => {
      forwardedUrl = String(input);
      forwardedOrigin = new Headers(init?.headers).get('Origin');
      forwardedBody = String(init?.body ?? '');
      return new Response(JSON.stringify({ playabilityStatus: { status: 'OK' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const res = await handleRequest(
      new Request('https://worker.example/youtubei/v1/player?key=abc', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ videoId: 'dQw4w9WgXcQ' }),
      }),
      mockFetch
    );

    assert.equal(res.status, 200);
    assert.equal(forwardedUrl, 'https://music.youtube.com/youtubei/v1/player?key=abc');
    assert.equal(forwardedOrigin, 'https://music.youtube.com');
    assert.equal(forwardedBody, JSON.stringify({ videoId: 'dQw4w9WgXcQ' }));
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  });

  it('uses iOS User-Agent and omits Origin for iOS client player and stream requests', async () => {
    let playerUa: string | null = null;
    let playerOrigin: string | null = null;
    let streamUa: string | null = null;
    let streamOrigin: string | null = null;

    const mockFetch: typeof fetch = async (input, init) => {
      const target = String(input);
      const h = new Headers(init?.headers);
      if (target.includes('/youtubei/v1/player')) {
        playerUa = h.get('User-Agent');
        playerOrigin = h.get('Origin');
        return new Response(JSON.stringify({ playabilityStatus: { status: 'OK' } }), { status: 200 });
      }
      streamUa = h.get('User-Agent');
      streamOrigin = h.get('Origin');
      return new Response('ok', { status: 206 });
    };

    await handleRequest(
      new Request('https://worker.example/youtubei/v1/player?key=abc', {
        method: 'POST',
        body: JSON.stringify({ videoId: 'eqQRPRcoIYo', context: { client: { clientName: 'iOS' } } }),
      }),
      mockFetch
    );
    await handleRequest(
      new Request(
        `https://worker.example/?url=${encodeURIComponent('https://rr2.googlevideo.com/videoplayback?c=IOS')}`,
        { method: 'GET' }
      ),
      mockFetch
    );

    assert.ok(playerUa?.startsWith('com.google.ios.youtube/20.11.6'));
    assert.equal(playerOrigin, null);
    assert.equal(streamUa, playerUa);
    assert.equal(streamOrigin, null);
  });

  it('echoes incoming x-request-id and generates one when missing', async () => {
    const withId = await handleRequest(
      new Request('https://worker.example/', {
        method: 'GET',
        headers: { 'x-request-id': 'req-edge-123' },
      })
    );
    assert.equal(withId.headers.get('x-request-id'), 'req-edge-123');

    const generated = await handleRequest(new Request('https://worker.example/', { method: 'GET' }));
    assert.ok(generated.headers.get('x-request-id'));
  });

  it('returns structured JSON error envelope on validation and upstream failures', async () => {
    const forbidden = await handleRequest(
      new Request('https://worker.example/?url=https%3A%2F%2F169.254.169.254%2Flatest', {
        method: 'GET',
        headers: { 'x-request-id': 'req-403' },
      })
    );
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.headers.get('x-request-id'), 'req-403');
    const forbiddenBody = (await forbidden.json()) as {
      statusCode: number;
      code: string;
      requestId: string;
      message: string;
    };
    assert.equal(forbiddenBody.statusCode, 403);
    assert.equal(forbiddenBody.code, 'FORBIDDEN');
    assert.equal(forbiddenBody.requestId, 'req-403');

    const failingFetch: typeof fetch = async () => {
      throw new Error('network down');
    };
    const upstreamErr = await handleRequest(
      new Request('https://worker.example/youtubei/v1/player', {
        method: 'POST',
        headers: { 'x-request-id': 'req-502' },
        body: '{}',
      }),
      failingFetch
    );
    assert.equal(upstreamErr.status, 502);
    assert.equal(upstreamErr.headers.get('x-request-id'), 'req-502');
    assert.equal(upstreamErr.headers.get('Access-Control-Allow-Origin'), '*');
    const errBody = (await upstreamErr.json()) as {
      statusCode: number;
      code: string;
      requestId: string;
    };
    assert.equal(errBody.statusCode, 502);
    assert.equal(errBody.code, 'UPSTREAM_ERROR');
    assert.equal(errBody.requestId, 'req-502');
  });
});
