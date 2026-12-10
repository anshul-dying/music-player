import { TrackTable } from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { toTrackData } from '../lib/mappers';
import { routeForBrowseId, useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';

export interface TrackListProps {
  tracks: Track[];
  /** Play only the clicked song plus its radio, instead of the whole list from there. */
  radioOnPlay?: boolean;
  showAlbum?: boolean;
  showThumbnails?: boolean;
}

export function TrackList({ tracks, radioOnPlay = false, showAlbum = true, showThumbnails = true }: TrackListProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.playbackState === 'playing');
  const { playTracks, playWithRadio, togglePlay } = usePlayerStore.getState();
  const navigate = useNavStore((s) => s.navigate);

  const play = (id: string) => {
    if (currentTrack?.videoId === id) {
      togglePlay();
      return;
    }
    const index = tracks.findIndex((t) => t.videoId === id);
    if (index === -1) return;
    if (radioOnPlay) playWithRadio(tracks[index]);
    else playTracks(tracks, index);
  };

  const openBrowse = (browseId?: string) => {
    const route = browseId ? routeForBrowseId(browseId) : null;
    if (route) navigate(route);
  };

  return (
    <TrackTable
      tracks={tracks.map(toTrackData)}
      currentTrackId={currentTrack?.videoId ?? null}
      isPlaying={isPlaying}
      showAlbum={showAlbum}
      showThumbnails={showThumbnails}
      onTrackSelect={(track) => play(track.id)}
      onTrackPlay={(track) => play(track.id)}
      onTrackPause={() => togglePlay()}
      onArtistClick={(_artist, artistId) => openBrowse(artistId)}
      onAlbumClick={(_album, albumId) => openBrowse(albumId)}
    />
  );
}
