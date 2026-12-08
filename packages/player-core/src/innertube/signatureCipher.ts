import { Innertube } from 'youtubei.js/web';
import { NetworkAdapter } from '../adapters/network';
import { getPlayerLogger } from '../logger';
import { AudioFormat } from '../types';

export interface DecipherPlayerLike {
  signature_timestamp?: number;
  decipher(
    url?: string,
    signature_cipher?: string,
    cipher?: string,
    this_response_nsig_cache?: Map<string, string>
  ): Promise<string>;
}

const AUDIO_ITAGS = new Set([251, 250, 249, 140, 139, 171]);

let cachedPlayer: DecipherPlayerLike | null = null;
let inFlightPlayer: Promise<DecipherPlayerLike | null> | null = null;

function isAudioFormat(fmt: AudioFormat): boolean {
  return (
    AUDIO_ITAGS.has(fmt.itag) ||
    Boolean(fmt.mimeType && fmt.mimeType.toLowerCase().startsWith('audio/'))
  );
}

export function getCachedSignatureTimestamp(): number | undefined {
  return cachedPlayer?.signature_timestamp;
}

export function resetSignaturePlayerCache(): void {
  cachedPlayer = null;
  inFlightPlayer = null;
}

function buildAdapterFetch(networkAdapter: NetworkAdapter): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : input.toString();
    if (url.startsWith('https://www.youtube.com/') || url.startsWith('https://music.youtube.com/')) {
      return networkAdapter.fetch(url, init);
    }
    return fetch(input, init);
  };
}

async function getOrCreatePlayer(networkAdapter: NetworkAdapter): Promise<DecipherPlayerLike | null> {
  if (cachedPlayer) return cachedPlayer;
  if (!inFlightPlayer) {
    inFlightPlayer = Innertube.create({
      retrieve_player: true,
      generate_session_locally: true,
      fetch: buildAdapterFetch(networkAdapter),
    })
      .then((yt) => {
        const player = (yt.session?.player as unknown as DecipherPlayerLike | undefined) ?? null;
        if (player) cachedPlayer = player;
        return player;
      })
      .catch((err) => {
        getPlayerLogger().warn(
          { err: err instanceof Error ? err.message : String(err) },
          'Failed to initialize YouTube player script for signatureCipher deciphering'
        );
        return null;
      })
      .finally(() => {
        inFlightPlayer = null;
      });
  }
  return inFlightPlayer;
}

/**
 * Deciphers `signatureCipher` into direct `url` values for audio formats that lack a direct `url`.
 * Returns the original array untouched when no audio format requires deciphering.
 */
export async function decipherAudioFormats(
  formats: AudioFormat[],
  networkAdapter: NetworkAdapter,
  options: { playerOverride?: DecipherPlayerLike } = {}
): Promise<AudioFormat[]> {
  const needsDecipher = formats.some((fmt) => isAudioFormat(fmt) && !fmt.url && Boolean(fmt.signatureCipher));
  if (!needsDecipher) return formats;

  const player = options.playerOverride ?? (await getOrCreatePlayer(networkAdapter));
  if (!player) return formats;

  const nsigCache = new Map<string, string>();
  return Promise.all(
    formats.map(async (fmt) => {
      if (!isAudioFormat(fmt) || fmt.url || !fmt.signatureCipher) {
        return fmt;
      }
      try {
        const url = await player.decipher(undefined, fmt.signatureCipher, undefined, nsigCache);
        if (url && url.startsWith('https://')) {
          return { ...fmt, url };
        }
      } catch (err) {
        getPlayerLogger().warn(
          { itag: fmt.itag, err: err instanceof Error ? err.message : String(err) },
          'Failed to decipher signatureCipher format'
        );
      }
      return fmt;
    })
  );
}
