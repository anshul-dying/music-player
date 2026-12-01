const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IOS_UA = 'com.google.ios.youtube/20.11.6 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X)';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Range, X-Target-Url, X-YouTube-Client-Name, X-YouTube-Client-Version, X-Goog-Visitor-Id, X-Origin',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type',
  'Access-Control-Max-Age': '86400',
};

function withCors(headers: HeadersInit = {}): Headers {
  const merged = new Headers(headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    merged.set(key, value);
  }
  return merged;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: withCors({ 'Content-Type': 'application/json; charset=utf-8' }),
  });
}

export function parseStreamTarget(rawUrl: string | null): URL | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443') return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'googlevideo.com' && !host.endsWith('.googlevideo.com')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function handleStreamProxy(
  request: Request,
  url: URL,
  fetchFn: typeof fetch
): Promise<Response> {
  const target = parseStreamTarget(url.searchParams.get('url'));
  if (!target) {
    return jsonResponse({ error: 'Forbidden or invalid stream target URL' }, 403);
  }

  const clientParam = (target.searchParams.get('c') || '').toUpperCase();
  const isNativeClient = ['VISIONOS', 'IOS', 'ANDROID', 'ANDROID_MUSIC', 'ANDROID_VR'].includes(clientParam);
  const userAgent =
    clientParam === 'IOS'
      ? IOS_UA
      : request.headers.get('User-Agent') || DEFAULT_UA;

  const upstreamHeaders = new Headers({
    'User-Agent': userAgent,
  });
  if (!isNativeClient) {
    upstreamHeaders.set('Origin', 'https://www.youtube.com');
    upstreamHeaders.set('Referer', 'https://www.youtube.com/');
  }

  const range = request.headers.get('Range');
  if (range) {
    upstreamHeaders.set('Range', range);
  }
  const contentType = request.headers.get('Content-Type');
  if (contentType && request.method === 'POST') {
    upstreamHeaders.set('Content-Type', contentType);
  }

  const upstream = await fetchFn(target.toString(), {
    method: request.method,
    headers: upstreamHeaders,
    body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
  });

  const responseHeaders = withCors();
  for (const header of ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'Cache-Control']) {
    const val = upstream.headers.get(header);
    if (val) responseHeaders.set(header, val);
  }

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

async function handleInnerTubeProxy(
  request: Request,
  url: URL,
  fetchFn: typeof fetch
): Promise<Response> {
  if (url.pathname.includes('..')) {
    return jsonResponse({ error: 'Invalid path' }, 400);
  }

  const targetUrl = `https://music.youtube.com${url.pathname}${url.search}`;
  const contentType = request.headers.get('Content-Type') || 'application/json';
  const bodyText = await request.text();

  let isIosClient = false;
  try {
    const parsed = JSON.parse(bodyText) as { context?: { client?: { clientName?: string } } };
    isIosClient = parsed?.context?.client?.clientName?.toUpperCase() === 'IOS';
  } catch {
    // Non-JSON body; keep default web headers
  }

  const upstreamHeaders = new Headers({
    'Content-Type': contentType,
    'User-Agent': isIosClient ? IOS_UA : request.headers.get('User-Agent') || DEFAULT_UA,
  });
  if (!isIosClient) {
    upstreamHeaders.set('Origin', 'https://music.youtube.com');
    upstreamHeaders.set('Referer', 'https://music.youtube.com/');
  }

  const upstream = await fetchFn(targetUrl, {
    method: 'POST',
    headers: upstreamHeaders,
    body: bodyText,
  });

  const responseHeaders = withCors({
    'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
  });

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export async function handleRequest(
  request: Request,
  fetchFn: typeof fetch = fetch
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    const headers = withCors();
    const requestedHeaders = request.headers.get('Access-Control-Request-Headers');
    if (requestedHeaders) {
      headers.set('Access-Control-Allow-Headers', requestedHeaders);
    }
    return new Response(null, { status: 204, headers });
  }

  const url = new URL(request.url);

  if (request.method === 'POST' && url.pathname.startsWith('/youtubei/v1/')) {
    return handleInnerTubeProxy(request, url, fetchFn);
  }

  if (
    (request.method === 'GET' || request.method === 'HEAD' || request.method === 'POST') &&
    (url.pathname === '/' || url.pathname === '/stream')
  ) {
    if (url.searchParams.has('url')) {
      return handleStreamProxy(request, url, fetchFn);
    }
    if (url.pathname === '/') {
      return jsonResponse({ ok: true, service: 'music-player-edge-proxy' });
    }
  }

  return jsonResponse({ error: 'Not found' }, 404);
}

export default {
  fetch(request: Request): Promise<Response> {
    return handleRequest(request);
  },
};
