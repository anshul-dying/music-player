declare const process: { env?: Record<string, string | undefined> } | undefined;

function getEdgeProxyBase(override?: string): string {
  if (override !== undefined) {
    return override.trim().replace(/\/+$/, '');
  }
  const literalEnv =
    typeof process !== 'undefined' && process?.env
      ? process.env.NEXT_PUBLIC_EDGE_STREAM_PROXY_URL
      : undefined;
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const raw = literalEnv ?? proc?.env?.NEXT_PUBLIC_EDGE_STREAM_PROXY_URL ?? '';
  return raw.trim().replace(/\/+$/, '');
}

/**
 * Resolves the fallback stream proxy URL for non-extension / proxied playback.
 * Supports offloading audio byte-range proxying to an external edge worker via
 * `NEXT_PUBLIC_EDGE_STREAM_PROXY_URL` to protect origin server egress & IP reputation.
 */
export function buildStreamProxyUrl(
  targetUrl: string,
  videoId?: string,
  options: { proxyBaseUrl?: string; edgeProxyUrl?: string } = {}
): string {
  if (targetUrl.includes('/stream?url=')) {
    if (videoId && !targetUrl.includes('&v=')) {
      return `${targetUrl}&v=${encodeURIComponent(videoId)}`;
    }
    return targetUrl;
  }

  const vParam = videoId ? `&v=${encodeURIComponent(videoId)}` : '';
  const edgeBase = getEdgeProxyBase(options.edgeProxyUrl);

  if (edgeBase) {
    return `${edgeBase}?url=${encodeURIComponent(targetUrl)}${vParam}`;
  }

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:3000';
  const proxyBase = options.proxyBaseUrl || '/api/yt';
  return `${origin}${proxyBase}/stream?url=${encodeURIComponent(targetUrl)}${vParam}`;
}

/**
 * Resolves an InnerTube API URL through the configured Cloudflare Worker edge proxy
 * when `NEXT_PUBLIC_EDGE_STREAM_PROXY_URL` is set, or falls back to `/api/yt/*`.
 */
export function buildInnerTubeProxyUrl(
  targetUrl: string,
  options: { proxyBaseUrl?: string; edgeProxyUrl?: string } = {}
): { url: string; isEdge: boolean } {
  const proxyBase = options.proxyBaseUrl || '/api/yt';
  try {
    const parsed = new URL(targetUrl);
    if (parsed.pathname.startsWith(proxyBase)) {
      return { url: targetUrl, isEdge: false };
    }

    const edgeBase = getEdgeProxyBase(options.edgeProxyUrl);
    if (edgeBase && parsed.pathname.startsWith('/youtubei/v1')) {
      return {
        url: `${edgeBase}${parsed.pathname}${parsed.search}`,
        isEdge: true,
      };
    }

    const cleanPath = parsed.pathname.replace(/^\/youtubei\/v1/, '');
    return {
      url: `${proxyBase}${cleanPath}${parsed.search}`,
      isEdge: false,
    };
  } catch {
    return { url: targetUrl, isEdge: false };
  }
}
