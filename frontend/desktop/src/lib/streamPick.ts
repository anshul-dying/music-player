/**
 * PlayerEngine hands its audio driver a DASH manifest as a data URI, because the web
 * player feeds it to Shaka. mpv wants one plain URL, so this picks the best audio
 * Representation out of that manifest.
 */

export interface PickedStream {
  url: string;
  itag: number;
  codecs: string;
  bandwidth: number;
}

const REPRESENTATION =
  /<Representation\s+id="(\d+)"[^>]*?codecs="([^"]*)"[^>]*?bandwidth="(\d+)"[\s\S]*?<BaseURL>([^<]*)<\/BaseURL>/g;

const XML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
};

function unescapeXml(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (entity) => XML_ENTITIES[entity] ?? entity);
}

export function decodeManifest(src: string): string {
  if (!src.startsWith('data:')) return src;
  const comma = src.indexOf(',');
  const meta = src.slice(5, comma);
  const payload = src.slice(comma + 1);
  if (meta.endsWith(';base64')) {
    const binary = atob(payload);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  return decodeURIComponent(payload);
}

/**
 * Returns the highest-bitrate Opus stream, or the highest-bitrate stream of any codec
 * when there is no Opus. Skips SABR placeholders, which mpv can't open.
 */
export function pickStream(src: string): PickedStream | null {
  if (/^https?:\/\//.test(src)) {
    return { url: src, itag: 0, codecs: '', bandwidth: 0 };
  }

  const candidates: PickedStream[] = [];
  for (const match of decodeManifest(src).matchAll(REPRESENTATION)) {
    const url = unescapeXml(match[4].trim());
    if (!/^https?:\/\//.test(url)) continue;
    candidates.push({
      url,
      itag: Number(match[1]),
      codecs: match[2],
      bandwidth: Number(match[3]),
    });
  }

  const isOpus = (stream: PickedStream) => stream.codecs.includes('opus');
  candidates.sort((a, b) => Number(isOpus(b)) - Number(isOpus(a)) || b.bandwidth - a.bandwidth);
  return candidates[0] ?? null;
}
