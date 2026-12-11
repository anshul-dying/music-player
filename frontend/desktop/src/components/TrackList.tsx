import type { ReactNode } from 'react';
import { TrackTable } from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { toTrackData } from '../lib/mappers';
import { useLibraryStore } from '../stores/library';
import { useModalStore } from '../stores/modals';
import { routeForBrowseId, useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { TrackMenuItems } from './track-menu/TrackContextMenu';

export interface TrackListProps {
  tracks: Track[];
  radioOnPlay?: boolean;
  showAlbum?: boolean;
  showThumbnails?: boolean;
  onRemoveFromPlaylist?: (videoId: string) => void;
  emptyFallback?: ReactNode;
  playControls?: { isPlaying: boolean; onPlay: () => void; onShuffle: () => void };
}

export function TrackList({
  tracks,
  radioOnPlay = false,
  showAlbum = true,
  showThumbnails = true,
  onRemoveFromPlaylist,
  emptyFallback,
}: TrackListProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.playbackState === 'playing');
  const { playTracks, playWithRadio, togglePlay } = usePlayerStore.getState();
  const likedTracks = useLibraryStore((s) => s.likedTracks);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const setAddToPlaylistTrack = useModalStore((s) => s.setAddToPlaylistTrack);
  const navigate = useNavStore((s) => s.navigate);

  if (tracks.length === 0 && emptyFallback) {
    return <>{emptyFallback}</>;
  }

  const likedIds = new Set(likedTracks.map((t) => t.videoId || t.id));

  const currentTrackId = currentTrack?.videoId || currentTrack?.id || null;

  const play = (id: string) => {
    if (currentTrackId === id) {
      togglePlay();
      return;
    }
    const index = tracks.findIndex((t) => (t.videoId || t.id) === id);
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
      tracks={tracks.map((t) => ({ ...toTrackData(t), isLiked: likedIds.has(t.videoId || t.id) }))}
      currentTrackId={currentTrackId}
      isPlaying={isPlaying}
      showAlbum={showAlbum}
      showThumbnails={showThumbnails}
      onTrackSelect={(track) => play(track.id)}
      onTrackPlay={(track) => play(track.id)}
      onTrackPause={() => togglePlay()}
      onArtistClick={(_artist, artistId) => openBrowse(artistId)}
      onAlbumClick={(_album, albumId) => openBrowse(albumId)}
      onLikeToggle={(trackData) => {
        const match = tracks.find((t) => (t.videoId || t.id) === trackData.id);
        if (match) void toggleLike(match);
      }}
      renderActions={(trackData) => {
        const match = tracks.find((t) => (t.videoId || t.id) === trackData.id);
        if (!match) return null;
        return (
          <TrackMenuItems
            track={match}
            onAddToPlaylist={setAddToPlaylistTrack}
            onRemoveFromPlaylist={onRemoveFromPlaylist}
          />
        );
      }}
    />
  );
}
