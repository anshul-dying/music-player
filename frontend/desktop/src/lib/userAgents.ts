/**
 * googlevideo checks that a stream request comes from the same kind of client that
 * asked InnerTube for it. The `c` query parameter of a stream URL names that client.
 */

const SAFARI_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const CHROME_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

const USER_AGENT_BY_CLIENT: Record<string, string> = {
  VISIONOS: SAFARI_MAC,
  IOS: 'com.google.ios.youtube/20.11.6 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X)',
  ANDROID: 'com.google.android.youtube/21.26.364 (Linux; U; Android 15; US) gzip',
  ANDROID_MUSIC: 'com.google.android.apps.youtube.music/6.40.52 (Linux; U; Android 14; US) gzip',
  TVHTML5:
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 TV Safari/537.36',
  WEB_REMIX: CHROME_DESKTOP,
  WEB: CHROME_DESKTOP,
};

/** User-Agent for an InnerTube client name, as sent in `X-YouTube-Client-Name`. */
export function userAgentForClient(clientName: string | null | undefined): string | undefined {
  return clientName ? USER_AGENT_BY_CLIENT[clientName.toUpperCase()] : undefined;
}

/** A browser User-Agent for requests that don't come from a specific client. */
export const DEFAULT_USER_AGENT = CHROME_DESKTOP;

export function userAgentForStream(url: string): string | undefined {
  try {
    return userAgentForClient(new URL(url).searchParams.get('c'));
  } catch {
    return undefined;
  }
}
