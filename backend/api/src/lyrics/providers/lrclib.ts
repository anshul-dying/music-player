import type { LyricsProvider, LyricsQuery, LyricsResult } from '../types.js';
import { parseLrc } from '../parser.js';
import { cleanArtist, cleanTitle } from '../sanitizer.js';

interface LrclibResponse {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string;
  syncedLyrics?: string;
}

const MAX_DURATION_DIFF_SEC = 10;
const TIGHT_DURATION_DIFF_SEC = 4;

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function tokenize(raw: string): string[] {
  const norm = normalizeText(raw);
  return norm ? norm.split(/\s+/) : [];
}

function textSimilarity(expectedRaw: string, candidateRaw: string): number {
  const expectedNorm = normalizeText(expectedRaw);
  const candidateNorm = normalizeText(candidateRaw);
  if (!expectedNorm || !candidateNorm) return 0;
  if (expectedNorm === candidateNorm) return 1;

  const expectedTokens = tokenize(expectedRaw);
  const candidateTokens = new Set(tokenize(candidateRaw));
  if (expectedTokens.length === 0 || candidateTokens.size === 0) return 0;

  let overlap = 0;
  for (const token of expectedTokens) {
    if (candidateTokens.has(token)) overlap++;
  }
  const recall = overlap / expectedTokens.length;
  const precision = overlap / candidateTokens.size;
  if (recall === 0 || precision === 0) return 0;
  return (2 * recall * precision) / (recall + precision);
}

function artistMatches(expectedArtist: string, candidateArtist: string): number {
  const expected = normalizeText(cleanArtist(expectedArtist));
  const candidate = normalizeText(cleanArtist(candidateArtist));
  if (!expected || !candidate) return 0;
  if (expected === candidate) return 1;
  if (candidate.includes(expected) || expected.includes(candidate)) return 0.85;
  return textSimilarity(expected, candidate);
}

export function scoreLrclibCandidate(
  query: LyricsQuery,
  candidate: LrclibResponse,
): number | null {
  if (!candidate.syncedLyrics && !candidate.plainLyrics && !candidate.instrumental) {
    return null;
  }

  // Enforce duration tolerance when both query and candidate provide durations.
  let durationScore = 0;
  if (
    query.durationSec !== undefined &&
    query.durationSec > 0 &&
    candidate.duration !== undefined &&
    candidate.duration > 0
  ) {
    const diff = Math.abs(candidate.duration - query.durationSec);
    if (diff > MAX_DURATION_DIFF_SEC) {
      return null;
    }
    durationScore = diff <= TIGHT_DURATION_DIFF_SEC ? 0.3 : 0.15;
  }

  let titleScore = 0;
  if (query.title) {
    const expectedTitle = cleanTitle(query.title) || query.title;
    const candidateTitle = cleanTitle(candidate.trackName ?? '') || (candidate.trackName ?? '');
    titleScore = textSimilarity(expectedTitle, candidateTitle);
    if (titleScore < 0.5) {
      return null;
    }
  }

  let artistScore = 0;
  if (query.artist) {
    const candidateArtist = candidate.artistName ?? '';
    artistScore = artistMatches(query.artist, candidateArtist);
    // Reject clear artist mismatches unless the track title is an exact match and candidate omits artist.
    if (candidateArtist && artistScore < 0.4) {
      return null;
    }
  }

  const syncedBonus = candidate.syncedLyrics ? 0.05 : 0;
  return titleScore * 2 + artistScore + durationScore + syncedBonus;
}

export class LrclibProvider implements LyricsProvider {
  readonly name = 'lrclib';
  private fetchFn: typeof fetch;

  constructor(customFetch?: typeof fetch) {
    this.fetchFn = customFetch ?? fetch;
  }

  async fetchLyrics(query: LyricsQuery): Promise<LyricsResult | null> {
    if (!query.title && !query.artist) {
      return null;
    }

    // 1. Try exact match: /api/get
    try {
      const exactResult = await this.fetchExact(query);
      if (exactResult) return exactResult;
    } catch {
      // Fallback to search
    }

    // 2. Try search: /api/search?q=...
    try {
      return await this.fetchSearch(query);
    } catch {
      return null;
    }
  }

  private async fetchExact(query: LyricsQuery): Promise<LyricsResult | null> {
    const params = new URLSearchParams();
    if (query.title) params.set('track_name', query.title);
    if (query.artist) params.set('artist_name', query.artist);
    if (query.durationSec !== undefined && query.durationSec > 0) {
      params.set('duration', Math.round(query.durationSec).toString());
    }

    const url = `https://lrclib.net/api/get?${params.toString()}`;
    const res = await this.fetchFn(url, {
      headers: {
        'User-Agent': 'MusicPlayer/1.0 (https://github.com/music-player)',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as LrclibResponse;
    return this.formatResult(query.videoId, data);
  }

  private async fetchSearch(query: LyricsQuery): Promise<LyricsResult | null> {
    const qParts = [query.artist, query.title].filter(Boolean).join(' ');
    const params = new URLSearchParams({ q: qParts });

    const url = `https://lrclib.net/api/search?${params.toString()}`;
    const res = await this.fetchFn(url, {
      headers: {
        'User-Agent': 'MusicPlayer/1.0 (https://github.com/music-player)',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return null;
    }

    const results = (await res.json()) as LrclibResponse[];
    if (!Array.isArray(results) || results.length === 0) {
      return null;
    }

    // Score and validate candidates against title, artist, and duration tolerance
    // rather than blindly picking results[0].
    let bestCandidate: LrclibResponse | undefined;
    let bestScore = -1;

    for (const item of results) {
      const score = scoreLrclibCandidate(query, item);
      if (score !== null && score > bestScore) {
        bestScore = score;
        bestCandidate = item;
      }
    }

    if (!bestCandidate) return null;

    return this.formatResult(query.videoId, bestCandidate);
  }

  private formatResult(videoId: string, data: LrclibResponse): LyricsResult | null {
    if (data.instrumental) {
      return {
        videoId,
        synced: false,
        lines: [],
        plainLyrics: '[Instrumental]',
        source: 'lrclib',
      };
    }

    if (data.syncedLyrics) {
      const parsed = parseLrc(data.syncedLyrics);
      return {
        videoId,
        synced: parsed.synced,
        lines: parsed.lines,
        plainLyrics: parsed.plainLyrics ?? data.plainLyrics,
        source: 'lrclib',
      };
    }

    if (data.plainLyrics) {
      return {
        videoId,
        synced: false,
        lines: [],
        plainLyrics: data.plainLyrics,
        source: 'lrclib',
      };
    }

    return null;
  }
}
