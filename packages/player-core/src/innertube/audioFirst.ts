import type { Track } from '../types';

export interface SponsorSegment {
  uuid: string;
  category: string;
  start: number;
  end: number;
}

export function scoreAtvPreference(
  track: Pick<Track, 'title' | 'artist' | 'thumbnails'>,
  musicVideoType?: string
): number {
  let score = 0;
  if (musicVideoType === 'MUSIC_VIDEO_TYPE_ATV') score += 100;
  else if (musicVideoType === 'MUSIC_VIDEO_TYPE_OMV' || musicVideoType === 'MUSIC_VIDEO_TYPE_UGC') score -= 20;

  const hasSquareArt = track.thumbnails?.some((t) => Boolean(t.width && t.width > 0 && t.width === t.height));
  if (hasSquareArt) score += 25;

  if (/\b(official\s*(music\s*)?video|music\s*video|live\s+at|reaction)\b/i.test(track.title)) {
    score -= 15;
  }
  if (/-\s*topic$/i.test(track.artist)) {
    score += 10;
  }
  return score;
}

export function preferOfficialAtvTracks(tracks: Track[]): Track[] {
  return [...tracks].sort((a, b) => scoreAtvPreference(b) - scoreAtvPreference(a));
}

export function findSponsorSkipTarget(
  segments: readonly SponsorSegment[],
  currentTimeSec: number
): number | null {
  for (const seg of segments) {
    if (currentTimeSec >= seg.start && currentTimeSec < seg.end - 0.5) {
      return seg.end;
    }
  }
  return null;
}

const sponsorCache = new Map<string, SponsorSegment[]>();

export async function fetchSponsorBlockSegments(videoId: string): Promise<SponsorSegment[]> {
  if (!videoId || typeof fetch !== 'function') return [];
  const cached = sponsorCache.get(videoId);
  if (cached) return cached;

  const categories = encodeURIComponent(JSON.stringify(['music_offtopic', 'intro', 'outro']));
  const url = `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(videoId)}&categories=${categories}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 2500) : null;

  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) {
      sponsorCache.set(videoId, []);
      return [];
    }
    const raw = (await res.json()) as Array<{
      UUID?: string;
      category?: string;
      segment?: [number, number];
    }>;
    const segments: SponsorSegment[] = (Array.isArray(raw) ? raw : [])
      .filter((item) => Array.isArray(item.segment) && item.segment.length === 2)
      .map((item) => ({
        uuid: item.UUID || `${videoId}-${item.segment![0]}`,
        category: item.category || 'music_offtopic',
        start: Number(item.segment![0]),
        end: Number(item.segment![1]),
      }))
      .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start);

    sponsorCache.set(videoId, segments);
    return segments;
  } catch {
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}
