import type { TrackData } from '@mp/dying';
import type { ShelfItemData, Track } from '@mp/player-core/native';

export function toTrackData(track: Track): TrackData {
  return {
    id: track.videoId || track.id,
    videoId: track.videoId,
    title: track.title,
    artist: track.artist,
    artistId: track.artistId,
    album: track.album,
    albumId: track.albumId,
    duration: track.duration,
    thumbnailUrl: track.thumbnail,
  };
}

/** A song card on a shelf carries only a few fields; the engine fills the rest on play. */
export function shelfItemToTrack(item: ShelfItemData): Track | null {
  if (!item.videoId) return null;
  return {
    id: item.videoId,
    videoId: item.videoId,
    title: item.title,
    artist: item.subtitle,
    duration: 0,
    thumbnail: item.thumbnail,
  };
}
