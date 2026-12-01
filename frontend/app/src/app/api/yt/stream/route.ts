import { NextRequest, NextResponse } from 'next/server';
import { getFreshRollingUrl } from '@/lib/yt-proxy/rollingUrl';
import { getBaseHeaders } from '@/lib/yt-proxy/streamHeaders';
import { buildStreamResponse, STREAM_CORS_HEADERS } from '@/lib/yt-proxy/streamResponse';
import { checkStreamAccess } from '@/lib/yt-proxy/streamGuard';
import { isValidVideoId, parseStreamTarget } from '@/lib/yt-proxy/streamTarget';
import {
  fetchFollowingRedirects,
  fetchWithFallback,
  UpstreamError,
} from '@/lib/yt-proxy/upstreamFetch';

export const dynamic = 'force-dynamic';

type Method = 'GET' | 'HEAD';

/**
 * googlevideo rejects HEAD (403/405) for most stream urls. Probe with a one
 * byte range instead: if that works the url is good, answer HEAD with a 200.
 */
async function probeWithRange(
  targetUrl: string,
  clientParam: string,
  signal: AbortSignal | undefined
): Promise<Response> {
  const probe = await fetchWithFallback(targetUrl, getBaseHeaders(clientParam, 'bytes=0-0'), signal);
  await probe.body?.cancel();
  if (!probe.ok) return probe;

  const headers = new Headers({ 'accept-ranges': 'bytes' });
  const contentType = probe.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  return new Response(null, { status: 200, headers });
}

async function handle(req: NextRequest, method: Method): Promise<NextResponse> {
  const guard = checkStreamAccess(req);
  if (!guard.ok) {
    return new NextResponse(guard.message, {
      status: guard.status,
      headers: guard.headers,
    });
  }

  try {
    const target = parseStreamTarget(req.nextUrl.searchParams.get('url'));
    if (!target.ok) {
      return new NextResponse(target.message, { status: target.status });
    }

    const videoIdParam =
      req.nextUrl.searchParams.get('v') ||
      req.nextUrl.searchParams.get('_v') ||
      req.nextUrl.searchParams.get('videoId');
    const videoId = isValidVideoId(videoIdParam) ? videoIdParam : '';
    const clientParam = target.url.searchParams.get('c') || '';
    const itagParam = parseInt(target.url.searchParams.get('itag') || '140', 10);
    const rangeHeader = req.headers.get('range');
    const headers = getBaseHeaders(clientParam, rangeHeader || undefined);

    let upstreamRes: Response | null = null;
    let upstreamFetchError: unknown = null;
    if (method === 'HEAD') {
      upstreamRes = await fetchFollowingRedirects(target.url.href, {
        method,
        headers,
        signal: req.signal,
      });
      if (!upstreamRes.ok) {
        await upstreamRes.body?.cancel();
        upstreamRes = await probeWithRange(target.url.href, clientParam, req.signal);
      }
    } else {
      try {
        upstreamRes = await fetchWithFallback(target.url.href, headers, req.signal);
      } catch (err) {
        if (err instanceof UpstreamError) throw err;
        upstreamFetchError = err;
      }
    }

    // 403 or upstream timeout/network failure on GET: mint a fresh URL and retry once
    if (
      method === 'GET' &&
      videoId &&
      !req.signal?.aborted &&
      (!upstreamRes || upstreamRes.status === 403)
    ) {
      const match = rangeHeader?.match(/bytes=(\d+)-/);
      const reqStart = match ? parseInt(match[1], 10) : 0;
      const freshUrl = await getFreshRollingUrl(videoId, itagParam, reqStart, undefined, clientParam);
      const fresh = freshUrl ? parseStreamTarget(freshUrl) : null;
      if (fresh?.ok) {
        const freshClient = fresh.url.searchParams.get('c') || clientParam;
        const retryRes = await fetchWithFallback(
          fresh.url.href,
          getBaseHeaders(freshClient, rangeHeader || undefined),
          req.signal
        );
        if (retryRes.ok) {
          await upstreamRes?.body?.cancel();
          upstreamRes = retryRes;
          upstreamFetchError = null;
        } else {
          await retryRes.body?.cancel();
          if (!upstreamRes) upstreamRes = retryRes;
        }
      }
    }

    if (!upstreamRes) {
      throw upstreamFetchError instanceof Error
        ? new UpstreamError(504, `Upstream stream timeout: ${upstreamFetchError.message}`)
        : new UpstreamError(502, 'Upstream stream request failed');
    }

    if (!upstreamRes.ok) {
      await upstreamRes.body?.cancel();
      return new NextResponse(`Upstream streaming error: HTTP ${upstreamRes.status}`, {
        status: upstreamRes.status,
      });
    }

    return buildStreamResponse(upstreamRes, rangeHeader, method);
  } catch (error: any) {
    if (error instanceof UpstreamError) {
      return new NextResponse(error.message, { status: error.status });
    }
    return new NextResponse(`Streaming error: ${error?.message || error}`, { status: 500 });
  } finally {
    guard.release();
  }
}

export async function GET(req: NextRequest) {
  return handle(req, 'GET');
}

export async function HEAD(req: NextRequest) {
  return handle(req, 'HEAD');
}

export async function POST(req: NextRequest) {
  const guard = checkStreamAccess(req);
  if (!guard.ok) {
    return new NextResponse(guard.message, { status: guard.status, headers: guard.headers });
  }
  try {
    const target = parseStreamTarget(req.nextUrl.searchParams.get('url'));
    if (!target.ok) {
      return new NextResponse(target.message, { status: target.status });
    }
    const clientParam = target.url.searchParams.get('c') || '';
    const headers = new Headers(getBaseHeaders(clientParam));
    const ct = req.headers.get('content-type');
    if (ct) headers.set('content-type', ct);
    const body = await req.arrayBuffer();
    const upstreamRes = await fetchFollowingRedirects(target.url.href, {
      method: 'POST',
      headers,
      body,
      signal: req.signal,
    });
    if (!upstreamRes.ok) {
      await upstreamRes.body?.cancel();
      return new NextResponse(`Upstream streaming error: HTTP ${upstreamRes.status}`, {
        status: upstreamRes.status,
        headers: STREAM_CORS_HEADERS,
      });
    }
    const respHeaders = new Headers(STREAM_CORS_HEADERS);
    const respCt = upstreamRes.headers.get('content-type');
    if (respCt) respHeaders.set('content-type', respCt);
    return new NextResponse(upstreamRes.body, { status: upstreamRes.status, headers: respHeaders });
  } catch (error: any) {
    if (error instanceof UpstreamError) {
      return new NextResponse(error.message, { status: error.status, headers: STREAM_CORS_HEADERS });
    }
    return new NextResponse(`Streaming error: ${error?.message || error}`, {
      status: 500,
      headers: STREAM_CORS_HEADERS,
    });
  } finally {
    guard.release();
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: STREAM_CORS_HEADERS });
}
