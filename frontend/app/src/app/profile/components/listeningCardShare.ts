import type { ProfileStatsRange, ProfileStatsResponse } from '@mp/api-contract';
import {
  LISTENING_CARD_THEMES,
  type ListeningCardThemeId,
} from './listeningCardThemes';

interface CompactSharePayload {
  v: 1;
  n: string;
  a?: string;
  r: ProfileStatsRange;
  t: ListeningCardThemeId;
  sec: number;
  st: number;
  sk: number;
  ua: number;
  ms: string | null;
  ta?: string;
  tt?: string;
  art?: string;
  br: number;
  op: number;
  hr: number[];
}

export interface DecodedListeningCardShare {
  displayName: string;
  avatarSrc?: string;
  range: ProfileStatsRange;
  themeId: ListeningCardThemeId;
  stats: ProfileStatsResponse;
}

const VALID_RANGES = new Set<ProfileStatsRange>(['7d', '30d', '1y', 'all']);

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replaceAll('-', '+').replaceAll('_', '/') + '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function isHttpUrl(value: unknown): value is string {
  return typeof value === 'string' && (value.startsWith('https://') || value.startsWith('http://'));
}

export function encodeListeningCardShare(
  displayName: string,
  range: ProfileStatsRange,
  themeId: ListeningCardThemeId,
  stats: ProfileStatsResponse,
  avatarSrc?: string,
): string {
  const hourly = Array.from({ length: 24 }, (_, hour) => {
    const match = stats.hourlyDistribution.find((b) => b.hour === hour);
    return match ? Math.max(0, Math.round(match.count)) : 0;
  });

  const heroArt = stats.topTracks[0]?.albumArt ?? stats.topArtists[0]?.albumArt ?? undefined;

  const payload: CompactSharePayload = {
    v: 1,
    n: displayName.slice(0, 60),
    ...(isHttpUrl(avatarSrc) ? { a: avatarSrc } : {}),
    r: range,
    t: themeId,
    sec: Math.max(0, Math.round(stats.totalListeningSec)),
    st: Math.max(0, Math.round(stats.totalStreams)),
    sk: Math.max(0, Math.round(stats.currentStreakDays)),
    ua: Math.max(0, Math.round(stats.uniqueArtists)),
    ms: stats.memberSince,
    ...(stats.topArtists[0]?.artist ? { ta: stats.topArtists[0].artist.slice(0, 80) } : {}),
    ...(stats.topTracks[0]?.title ? { tt: stats.topTracks[0].title.slice(0, 80) } : {}),
    ...(isHttpUrl(heroArt) ? { art: heroArt } : {}),
    br: Math.max(0, Math.round(stats.telemetry.avgBitrateKbps)),
    op: Math.max(0, Math.min(100, Math.round(stats.telemetry.opusItag251Pct))),
    hr: hourly,
  };

  return toBase64Url(JSON.stringify(payload));
}

export function decodeListeningCardShare(encoded: string): DecodedListeningCardShare | null {
  try {
    if (!encoded || encoded.length > 4096) return null;
    const raw = JSON.parse(fromBase64Url(encoded)) as Partial<CompactSharePayload>;
    if (!raw || raw.v !== 1 || typeof raw.n !== 'string') return null;

    const range: ProfileStatsRange = VALID_RANGES.has(raw.r as ProfileStatsRange)
      ? (raw.r as ProfileStatsRange)
      : '30d';
    const themeId: ListeningCardThemeId =
      raw.t && raw.t in LISTENING_CARD_THEMES ? (raw.t as ListeningCardThemeId) : 'ember';

    const hr = Array.isArray(raw.hr) ? raw.hr.slice(0, 24) : [];
    const hourlyDistribution = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      count: typeof hr[hour] === 'number' && Number.isFinite(hr[hour]) ? Math.max(0, hr[hour]) : 0,
      totalMs: 0,
    }));

    const art = isHttpUrl(raw.art) ? raw.art : null;

    const stats: ProfileStatsResponse = {
      range,
      totalListeningSec: typeof raw.sec === 'number' ? Math.max(0, raw.sec) : 0,
      totalStreams: typeof raw.st === 'number' ? Math.max(0, raw.st) : 0,
      uniqueArtists: typeof raw.ua === 'number' ? Math.max(0, raw.ua) : 0,
      uniqueAlbums: 0,
      currentStreakDays: typeof raw.sk === 'number' ? Math.max(0, raw.sk) : 0,
      longestStreakDays: 0,
      topArtists: raw.ta
        ? [{ artist: raw.ta, albumArt: art, plays: 0, totalMs: 0, trackCount: 0 }]
        : [],
      topTracks: raw.tt
        ? [{
            videoId: 'shared',
            title: raw.tt,
            artist: raw.ta ?? '',
            album: null,
            albumArt: art,
            durationSec: 0,
            plays: 0,
            totalMs: 0,
          }]
        : [],
      topAlbums: [],
      activityDays: [],
      hourlyDistribution,
      telemetry: {
        avgBitrateKbps: typeof raw.br === 'number' ? Math.max(0, raw.br) : 0,
        opusItag251Pct: typeof raw.op === 'number' ? Math.max(0, Math.min(100, raw.op)) : 0,
        aacItag140Pct: 0,
        preferredSpeed: 1,
      },
      connectedServices: { youtubeExtension: false, spotify: false },
      memberSince: typeof raw.ms === 'string' ? raw.ms : null,
    };

    return {
      displayName: raw.n,
      avatarSrc: isHttpUrl(raw.a) ? raw.a : undefined,
      range,
      themeId,
      stats,
    };
  } catch {
    return null;
  }
}

export function buildListeningCardShareUrl(
  origin: string,
  displayName: string,
  range: ProfileStatsRange,
  themeId: ListeningCardThemeId,
  stats: ProfileStatsResponse,
  avatarSrc?: string,
): string {
  const encoded = encodeListeningCardShare(displayName, range, themeId, stats, avatarSrc);
  return `${origin}/share/listening?d=${encoded}`;
}
