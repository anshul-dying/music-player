import type { Track } from '@mp/player-core/native';

/**
 * Labels often upload a song twice: as a music video and as an audio-only "Song".
 * Some music videos are blocked for every client that gives mpv a whole-file URL
 * (VISIONOS answers "This video is not available"), while the Song upload plays.
 * These helpers find that other upload.
 */

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function artistNames(artist: string): Set<string> {
  return new Set(
    artist
      .split(/,|&|\band\b|\bfeat\.?|\bft\.?|\bx\b/i)
      .map(normalize)
      .filter(Boolean),
  );
}

/**
 * Same title and at least one shared artist, under another videoId. Length is not
 * compared: a music video is often a cut of the song (197 s against 318 s for one
 * Saiyaara track), and remixes, reprises and live takes carry their own titles.
 */
export function isSongTwin(original: Track, candidate: Track): boolean {
  if (!candidate.videoId || candidate.videoId === original.videoId) return false;
  if (normalize(candidate.title) !== normalize(original.title)) return false;
  const originalArtists = artistNames(original.artist);
  return [...artistNames(candidate.artist)].some((name) => originalArtists.has(name));
}

export function searchQueryFor(track: Track): string {
  const firstArtist = track.artist.split(/,|&/)[0]?.trim() ?? '';
  return `${track.title} ${firstArtist}`.trim();
}

/**
 * The twin keeps the original's album and art. Its length is the twin's own, or 0
 * (unknown) until mpv reports it, since the original's length may be a video edit.
 */
export function mergeTwin(original: Track, twin: Track): Track {
  return {
    ...original,
    id: twin.videoId,
    videoId: twin.videoId,
    duration: twin.duration,
    thumbnail: original.thumbnail || twin.thumbnail,
    thumbnails: original.thumbnails ?? twin.thumbnails,
  };
}
