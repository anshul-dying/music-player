import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import type { NetworkAdapter } from '@mp/player-core/native';
import { DEFAULT_USER_AGENT, userAgentForClient } from './userAgents';

const CONNECT_TIMEOUT_MS = 10_000;
const REQUEST_TIMEOUT_MS = 20_000;

/**
 * The HTTP plugin stamps every request with the webview's Origin (`tauri://localhost`, or
 * the Vite URL in dev) and its own User-Agent. YouTube answers both with 403, so YouTube
 * hosts get their own origin and every other host gets none. An empty Origin tells the
 * plugin to drop the header (needs the `unsafe-headers` feature in Cargo.toml).
 */
export function withYouTubeHeaders(url: string, init?: RequestInit): Headers {
  const headers = new Headers(init?.headers);
  if (!headers.has('Origin')) {
    const host = new URL(url).hostname;
    headers.set('Origin', host.endsWith('youtube.com') ? `https://${host}` : '');
  }
  if (!headers.has('User-Agent')) {
    const clientUa = userAgentForClient(headers.get('X-YouTube-Client-Name'));
    headers.set('User-Agent', clientUa ?? DEFAULT_USER_AGENT);
  }
  return headers;
}

/**
 * Sends YouTube requests from Rust through the Tauri HTTP plugin, so the webview's CORS
 * rules never apply. This replaces the browser extension and the `/api/yt` proxy the
 * web app needs. Allowed hosts live in `src-tauri/capabilities/default.json`.
 */
export class TauriHttpAdapter implements NetworkAdapter {
  readonly name = 'tauri-http';

  fetch(url: string, init?: RequestInit): Promise<Response> {
    return tauriFetch(url, {
      ...init,
      headers: withYouTubeHeaders(url, init),
      // The plugin waits forever by default, and one stalled request would hang a page or a play.
      signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      connectTimeout: CONNECT_TIMEOUT_MS,
    });
  }

  async postJson<T = unknown>(url: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
    const response = await this.fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`[TauriHttpAdapter] HTTP ${response.status}: ${response.statusText}`);
    }
    return response.json() as Promise<T>;
  }
}
