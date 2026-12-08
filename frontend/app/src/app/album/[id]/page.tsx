'use client';

import React, { useTransition } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Play, Pause, Shuffle, Share2, Disc3, Clock } from 'lucide-react';
import {
  Container,
  Box,
  Flex,
  Stack,
  Heading,
  Badge,
  Button,
  IconButton,
  TrackRow,
  Skeleton,
  EmptyState,
  useToast,
} from '@mp/dying';
import { buildAlbumShareUrl, shareOrCopyLink } from '@/lib/shareLink';
import { usePlayerStore, toTrackData } from '@/stores/playerStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { useTrackMenu } from '@/components/track-menu/useTrackMenu';
import { queryKeys } from '@/lib/queryKeys';
import { type Track } from '@mp/player-core';

export default function AlbumPage() {
  const params = useParams();
  const router = useRouter();
  const [, startTransition] = useTransition();

  const rawId = params?.id as string | undefined;
  const albumId = rawId ? decodeURIComponent(rawId) : '';

  const {
    getAlbum,
    currentTrack,
    playbackState,
    playTrack,
    setQueue,
    play,
    pause,
    togglePlay,
  } = usePlayerStore();

  const isLiked = useLibraryStore((s) => s.isLiked);
  const renderTrackMenu = useTrackMenu();
  const { toast } = useToast();

  const { data: album = null, isPending, error: queryError } = useQuery({
    queryKey: queryKeys.album(albumId),
    queryFn: () => getAlbum(albumId),
    enabled: Boolean(albumId),
  });
  const isLoading = Boolean(albumId) && isPending && !album;
  const error = queryError instanceof Error ? queryError.message : queryError ? 'Failed to load album' : null;

  const isAlbumActive = Boolean(
    album && currentTrack && album.tracks.some((t) => (t.videoId || t.id) === (currentTrack.videoId || currentTrack.id))
  );
  const isPlaying = playbackState === 'playing';
  const isThisAlbumPlaying = isAlbumActive && isPlaying;

  const handlePlayAlbum = (shuffle = false) => {
    if (!album || album.tracks.length === 0) return;

    if (isThisAlbumPlaying && !shuffle) {
      pause();
      return;
    }

    if (isAlbumActive && playbackState === 'paused' && !shuffle) {
      play();
      return;
    }

    const albumTracks = [...album.tracks];
    if (shuffle) {
      for (let i = albumTracks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [albumTracks[i], albumTracks[j]] = [albumTracks[j], albumTracks[i]];
      }
    }

    setQueue(albumTracks, 0, false);
    playTrack(albumTracks[0]);
  };

  const handleTrackSelect = (track: Track, index: number) => {
    if (!album) return;
    const isCurrent = currentTrack && (currentTrack.videoId === track.videoId || currentTrack.id === track.id);
    if (isCurrent) {
      togglePlay();
      return;
    }
    setQueue(album.tracks, index, false);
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

  if (error || !album) {
    return (
      <Container size="xl" className="py-16 px-4">
        <EmptyState
          icon={<Disc3 size={36} className="text-text-tertiary" />}
          title="Album Not Found"
          description={error || "We couldn't locate this album."}
          actionSlot={
            <Button variant="secondary" onClick={() => router.push('/')}>
              Return Home
            </Button>
          }
        />
      </Container>
    );
  }

  return (
    <Container size="xl" className="py-6 px-4 sm:px-6 pb-24">
      {/* Album Header */}
      <Flex
        gap="6"
        className="flex-col sm:flex-row items-center sm:items-end mb-10 pb-8 border-b border-border-subtle"
      >
        {/* Cover Art */}
        <Box className="relative w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64 rounded-2xl overflow-hidden border border-border-subtle bg-surface shrink-0 shadow-2xl">
          {album.coverUrl ? (
            <img
              src={album.coverUrl}
              alt={album.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <Flex align="center" justify="center" className="w-full h-full text-text-tertiary">
              <Disc3 size={48} />
            </Flex>
          )}
        </Box>

        {/* Album Meta */}
        <Stack gap="3" className="min-w-0 flex-1 text-center sm:text-left">
          <Badge variant="glass" className="w-fit self-center sm:self-start">
            ALBUM
          </Badge>

          <Heading level={1} className="text-2xl sm:text-4xl md:text-5xl font-black text-text-primary tracking-tight">
            {album.title}
          </Heading>

          <Flex align="center" gap="2" className="justify-center sm:justify-start text-sm text-text-secondary flex-wrap">
            {album.artistBrowseId ? (
              <span
                onClick={() => startTransition(() => router.push(`/artist/${album.artistBrowseId}`))}
                className="font-medium text-text-primary hover:underline cursor-pointer"
              >
                {album.artist}
              </span>
            ) : (
              <span className="font-medium text-text-primary">{album.artist}</span>
            )}
            {album.year && <span>• {album.year}</span>}
            <span>• {album.tracks.length} songs</span>
          </Flex>

          <Flex align="center" gap="3" className="pt-3 justify-center sm:justify-start flex-wrap">
            <Button
              variant="primary"
              size="lg"
              className="rounded-full font-bold px-7 shadow-xl shadow-white/10 hover:scale-105 active:scale-95 transition-all"
              leftIcon={
                isThisAlbumPlaying ? (
                  <Pause size={18} className="fill-current" />
                ) : (
                  <Play size={18} className="fill-current ml-0.5" />
                )
              }
              onClick={() => handlePlayAlbum(false)}
            >
              {isThisAlbumPlaying ? 'Pause' : 'Play album'}
            </Button>
            <Button
              variant="glass"
              size="lg"
              className="rounded-full font-semibold px-5 hover:scale-105 active:scale-95 transition-all"
              leftIcon={<Shuffle size={18} />}
              onClick={() => handlePlayAlbum(true)}
            >
              Shuffle
            </Button>
            <IconButton
              aria-label="Share album"
              variant="glass"
              shape="circle"
              size="lg"
              icon={<Share2 size={19} />}
              onClick={() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                void shareOrCopyLink({
                  url: buildAlbumShareUrl(origin, album.id || albumId),
                  title: album.title,
                  text: album.artist,
                  toast,
                });
              }}
            />
          </Flex>
        </Stack>
      </Flex>

      {/* Tracklist */}
      <Box>
        <Flex align="center" justify="between" className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-text-tertiary border-b border-border-subtle mb-2">
          <span># Title</span>
          <Flex align="center" gap="1">
            <Clock size={13} />
            <span className="sr-only">Duration</span>
          </Flex>
        </Flex>

        <Stack gap="1">
          {album.tracks.map((track, idx) => {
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
                showAlbum={false}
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
                  const target = artistId || album.artistBrowseId;
                  if (target) {
                    startTransition(() => router.push(`/artist/${target}`));
                  }
                }}
              />
            );
          })}
        </Stack>
      </Box>
    </Container>
  );
}
