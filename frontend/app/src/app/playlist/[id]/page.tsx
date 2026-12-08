'use client';

import React, { useTransition } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, ListMusic, Clock } from 'lucide-react';
import {
  Container,
  Box,
  Flex,
  Stack,
  Button,
  TrackRow,
  Skeleton,
  EmptyState,
  useToast,
} from '@mp/dying';
import {
  buildPlaylistShareUrl,
  shareOrCopyLink,
  shareYouTubePlaylist,
} from '@/lib/shareLink';
import { usePlayerStore, toTrackData } from '@/stores/playerStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { type Track } from '@mp/player-core';
import { useTrackMenu } from '@/components/track-menu/useTrackMenu';
import { isLibraryPlaylistId } from '@/components/track-menu/isLibraryPlaylistId';
import { PlaylistHeader } from '../components/PlaylistHeader';
import { DeletePlaylistDialog } from '@/components/DeletePlaylistDialog';
import { loadPlaylistData } from '../utils/loadPlaylistData';
import { queryKeys } from '@/lib/queryKeys';

export default function PlaylistPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [, startTransition] = useTransition();

  const rawId = params?.id as string | undefined;
  const playlistId = rawId ? decodeURIComponent(rawId) : '';

  const {
    getPlaylist,
    currentTrack,
    playbackState,
    playTrack,
    setQueue,
    play,
    pause,
    togglePlay,
  } = usePlayerStore();

  const { playlists, fetchLibrary, fetchPlaylistTracks, isLiked } = useLibraryStore();
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const { toast } = useToast();

  const { data: playlistData, isPending, error: queryError } = useQuery({
    queryKey: queryKeys.playlist(playlistId),
    queryFn: () => loadPlaylistData(playlistId, getPlaylist, fetchLibrary, fetchPlaylistTracks),
    enabled: Boolean(playlistId),
  });

  const title = playlistData?.title ?? '';
  const description = playlistData?.description;
  const author = playlistData?.author;
  const coverUrl = playlistData?.coverUrl;
  const tracks: Track[] = playlistData?.tracks ?? [];
  const isLoading = Boolean(playlistId) && isPending && !playlistData;
  const error = queryError instanceof Error ? queryError.message : queryError ? 'Failed to load playlist' : null;

  const ownedPlaylist = playlists.find((p) => p.id === playlistId);
  const renderTrackMenu = useTrackMenu({
    playlistId:
      ownedPlaylist && ownedPlaylist.source !== 'youtube' && isLibraryPlaylistId(playlistId)
        ? playlistId
        : undefined,
    onRemovedFromPlaylist: (removed) => {
      queryClient.setQueryData(queryKeys.playlist(playlistId), (prev: typeof playlistData) =>
        prev
          ? {
              ...prev,
              tracks: prev.tracks.filter(
                (t) => (t.videoId || t.id) !== (removed.videoId || removed.id)
              ),
            }
          : prev
      );
    },
  });

  const isPlaylistActive = Boolean(
    currentTrack && tracks.some((t) => (t.videoId || t.id) === (currentTrack.videoId || currentTrack.id))
  );
  const isPlaying = playbackState === 'playing';
  const isThisPlaylistPlaying = isPlaylistActive && isPlaying;

  const handlePlayAll = (shuffle = false) => {
    if (tracks.length === 0) return;

    if (isThisPlaylistPlaying && !shuffle) {
      pause();
      return;
    }

    if (isPlaylistActive && playbackState === 'paused' && !shuffle) {
      play();
      return;
    }

    const playlistTracks = [...tracks];
    if (shuffle) {
      for (let i = playlistTracks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [playlistTracks[i], playlistTracks[j]] = [playlistTracks[j], playlistTracks[i]];
      }
    }

    setQueue(playlistTracks, 0, false);
    playTrack(playlistTracks[0]);
  };

  const handleTrackSelect = (track: Track, index: number) => {
    const isCurrent = currentTrack && (currentTrack.videoId === track.videoId || currentTrack.id === track.id);
    if (isCurrent) {
      togglePlay();
      return;
    }
    setQueue(tracks, index, false);
    playTrack(track);
  };

  if (isLoading) {
    return (
      <Container size="xl" className="py-8 px-4 sm:px-6">
        <Flex gap="6" className="flex-col sm:flex-row items-center sm:items-end mb-8">
          <Skeleton className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl shrink-0" />
          <Stack gap="3" className="w-full">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-10 w-32" />
          </Stack>
        </Flex>
        <Stack gap="3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Stack>
      </Container>
    );
  }

  if (error) {
    return (
      <Container size="xl" className="py-16 px-4">
        <EmptyState
          icon={<ListMusic size={36} className="text-text-tertiary" />}
          title="Playlist Not Found"
          description={error}
          actionSlot={
            <Button variant="secondary" onClick={() => router.push('/')}>
              Return Home
            </Button>
          }
        />
      </Container>
    );
  }

  const isLikedPlaylist = playlistId === 'liked';
  const isYouTubePlaylist =
    !isLikedPlaylist &&
    (ownedPlaylist?.source === 'youtube' ||
      (Boolean(ownedPlaylist) && !isLibraryPlaylistId(playlistId)) ||
      (!ownedPlaylist && !isLibraryPlaylistId(playlistId)));
  const canDeletePlaylist =
    !isLikedPlaylist &&
    isLibraryPlaylistId(playlistId) &&
    Boolean(ownedPlaylist && ownedPlaylist.source !== 'youtube');

  return (
    <Container size="xl" className="py-6 px-4 sm:px-6 pb-24">
      {/* Playlist Header */}
      <PlaylistHeader
        title={title}
        description={description}
        author={author}
        coverUrl={coverUrl}
        isLikedPlaylist={isLikedPlaylist}
        trackCount={tracks.length}
        isThisPlaylistPlaying={isThisPlaylistPlaying}
        onPlayAll={handlePlayAll}
        onShare={
          !isLikedPlaylist && playlistId
            ? () => {
                if (isYouTubePlaylist) {
                  shareYouTubePlaylist({
                    ytPlaylistId:
                      ownedPlaylist?.ytPlaylistId ||
                      (!isLibraryPlaylistId(playlistId) ? playlistId : undefined),
                    title: title || 'YouTube Playlist',
                    toast,
                  });
                  return;
                }
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                void shareOrCopyLink({
                  url: buildPlaylistShareUrl(origin, playlistId),
                  title: title || 'Playlist',
                  toast,
                });
              }
            : undefined
        }
        onDelete={canDeletePlaylist ? () => setDeleteDialogOpen(true) : undefined}
      />

      {canDeletePlaylist && (
        <DeletePlaylistDialog
          playlist={{ id: playlistId, name: title || ownedPlaylist?.name || 'Playlist' }}
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          onDeleted={() => router.push('/library')}
        />
      )}

      {/* Tracklist */}
      {tracks.length === 0 ? (
        <EmptyState
          icon={isLikedPlaylist ? <Heart size={32} /> : <ListMusic size={32} />}
          title={isLikedPlaylist ? 'No Liked Songs Yet' : 'Empty Playlist'}
          description={
            isLikedPlaylist
              ? 'Heart any song in the player or list to build your collection.'
              : 'Add songs from search or quick picks to start listening.'
          }
          actionSlot={
            <Button variant="secondary" onClick={() => router.push('/')}>
              Explore Music
            </Button>
          }
        />
      ) : (
        <Box>
          <Flex
            align="center"
            justify="between"
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-text-tertiary border-b border-border-subtle mb-2"
          >
            <span># Title</span>
            <Flex align="center" gap="1">
              <Clock size={13} />
              <span className="sr-only">Duration</span>
            </Flex>
          </Flex>

          <Stack gap="1">
            {tracks.map((track, idx) => {
              const isTrackActive =
                currentTrack?.videoId === track.videoId || currentTrack?.id === track.id;

              return (
                <TrackRow
                  key={track.videoId || track.id || idx}
                  index={idx}
                  track={toTrackData(track, isLiked(track.videoId || track.id))}
                  isActive={isTrackActive}
                  isPlaying={isTrackActive && isPlaying}
                  actions={renderTrackMenu(track)}
                  onSelect={() => handleTrackSelect(track, idx)}
                  onPlay={() => {
                    if (isTrackActive) {
                      togglePlay();
                    } else {
                      handleTrackSelect(track, idx);
                    }
                  }}
                  onPause={() => togglePlay()}
                  onArtistClick={(_artist, artistId) => {
                    if (artistId) {
                      startTransition(() => router.push(`/artist/${artistId}`));
                    }
                  }}
                  onAlbumClick={(_album, albumId) => {
                    if (albumId) {
                      startTransition(() => router.push(`/album/${albumId}`));
                    }
                  }}
                />
              );
            })}
          </Stack>
        </Box>
      )}
    </Container>
  );
}
