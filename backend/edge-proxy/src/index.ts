import {
  AppError,
  AuthError,
  NotFoundError,
  UpstreamError,
  ValidationError,
  type Logger,
} from '@mp/observability';
import {
  REQUEST_ID_HEADER,
  buildEdgeErrorResponse,
  createEdgeLogger,
  getOrCreateRequestId,
} from '@mp/observability/edge';

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IOS_UA = 'com.google.ios.youtube/20.11.6 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X)';

const baseLogger = createEdgeLogger({ service: 'edge-proxy' });

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Range, X-Request-Id, X-Target-Url, X-YouTube-Client-Name, X-YouTube-Client-Version, X-Goog-Visitor-Id, X-Origin',
  'Access-Control-Expose-Headers':
    'Content-Length, Content-Range, Accept-Ranges, Content-Type, X-Request-Id',
  'Access-Control-Max-Age': '86400',
};

function withCors(headers: HeadersInit = {}, requestId?: string): Headers {
  const merged = new Headers(headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    merged.set(key, value);
  }
  if (requestId) {
    merged.set(REQUEST_ID_HEADER, requestId);
  }
  return merged;
}

function jsonResponse(body: unknown, status = 200, requestId?: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: withCors({ 'Content-Type': 'application/json; charset=utf-8' }, requestId),
  });
}

function errorResponse(err: unknown, requestId: string): Response {
  return buildEdgeErrorResponse(err, { requestId, headers: CORS_HEADERS });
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
  fetchFn: typeof fetch,
  requestId: string,
  logger: Logger
): Promise<Response> {
  const target = parseStreamTarget(url.searchParams.get('url'));
  if (!target) {
    logger.warn({ path: url.pathname }, 'rejected invalid or forbidden stream target');
    return errorResponse(
      new AuthError('Forbidden or invalid stream target URL', { statusCode: 403 }),
      requestId
    );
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

  let upstream: Response;
  try {
    upstream = await fetchFn(target.toString(), {
      method: request.method,
      headers: upstreamHeaders,
      body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
    });
  } catch (err) {
    logger.error({ err, host: target.hostname }, 'upstream stream fetch failed');
    return errorResponse(new UpstreamError('Upstream stream request failed', { cause: err }), requestId);
  }

  if (upstream.status >= 500) {
    logger.warn({ status: upstream.status, host: target.hostname }, 'upstream stream returned 5xx');
  }

  const responseHeaders = withCors({}, requestId);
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
  fetchFn: typeof fetch,
  requestId: string,
  logger: Logger
): Promise<Response> {
  if (url.pathname.includes('..')) {
    logger.warn({ path: url.pathname }, 'rejected innertube path traversal');
    return errorResponse(new ValidationError('Invalid path'), requestId);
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

  let upstream: Response;
  try {
    upstream = await fetchFn(targetUrl, {
      method: 'POST',
      headers: upstreamHeaders,
      body: bodyText,
    });
  } catch (err) {
    logger.error({ err, path: url.pathname }, 'upstream innertube fetch failed');
    return errorResponse(new UpstreamError('Upstream innertube request failed', { cause: err }), requestId);
  }

  if (upstream.status >= 500) {
    logger.warn({ status: upstream.status, path: url.pathname }, 'upstream innertube returned 5xx');
  }

  const responseHeaders = withCors(
    { 'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8' },
    requestId
  );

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
  const requestId = getOrCreateRequestId(request);
  const logger = baseLogger.child({ requestId, method: request.method });

  try {
    if (request.method === 'OPTIONS') {
      const headers = withCors({}, requestId);
      const requestedHeaders = request.headers.get('Access-Control-Request-Headers');
      if (requestedHeaders) {
        headers.set('Access-Control-Allow-Headers', requestedHeaders);
      }
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname.startsWith('/youtubei/v1/')) {
      return await handleInnerTubeProxy(request, url, fetchFn, requestId, logger);
    }

    if (
      (request.method === 'GET' || request.method === 'HEAD' || request.method === 'POST') &&
      (url.pathname === '/' || url.pathname === '/stream')
    ) {
      if (url.searchParams.has('url')) {
        return await handleStreamProxy(request, url, fetchFn, requestId, logger);
      }
      if (url.pathname === '/') {
        return jsonResponse({ ok: true, service: 'music-player-edge-proxy' }, 200, requestId);
      }
    }

    return errorResponse(new NotFoundError('Not found'), requestId);
  } catch (err) {
    logger.error({ err }, 'unhandled edge-proxy error');
    const mapped = err instanceof AppError ? err : new UpstreamError('Edge proxy request failed', { cause: err });
    return errorResponse(mapped, requestId);
  }
}

export default {
  fetch(request: Request): Promise<Response> {
    return handleRequest(request);
  },
};
