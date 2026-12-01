'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getWebLogger } from '../lib/telemetry';
import {
  AmbientAura,
  Flex,
  Box,
  Grid,
  Stack,
  Skeleton,
  MoodChipBar,
  type MoodChipData,
  type TrackData,
} from '@mp/dying';
import { usePlayerStore, type Track } from '../stores/playerStore';
import { useLibraryStore } from '../stores/libraryStore';
import { useYouTubeAuthStore } from '../stores/youtubeAuthStore';
import { toRecentlyPlayed } from '../stores/library/recentlyPlayed';
import { getGuestLikes } from '../stores/library/guestStorage';
import { type MediaShelfData, generateSyntheticShelves } from '@mp/player-core';
import { HomeQuickPicks } from '../components/home/HomeQuickPicks';
import { HomeShelves } from '../components/home/HomeShelves';
import { HomeSyncBanner } from '../components/home/HomeSyncBanner';
import { queryKeys } from '../lib/queryKeys';

export default function HomePage() {
  const {
    currentTrack,
    playbackState,
    playTrack,
    pause,
    setQueue,
    addToQueue,
    getHomeFeed,
    getNextRadio,
    networkAdapterType,
  } = usePlayerStore();

  const isYouTubeAuthenticated = useYouTubeAuthStore((s) => s.isYouTubeAuthenticated);
  const { isLiked, history, likedTracks } = useLibraryStore();

  const userTracks = useMemo(() => {
    const fromHistory = toRecentlyPlayed(history);
    if (fromHistory.length > 0) return fromHistory;
    if (likedTracks && likedTracks.length > 0) return likedTracks;
    return typeof window !== 'undefined' ? getGuestLikes() : [];
  }, [history, likedTracks]);

  const [moodChips, setMoodChips] = useState<MoodChipData[]>([]);
  const [activeMoodChipId, setActiveMoodChipId] = useState<string | null>(null);

  const { data: feed, isPending, isFetching } = useQuery({
    queryKey: queryKeys.homeFeed(activeMoodChipId, isYouTubeAuthenticated, networkAdapterType),
    queryFn: () =>
      getHomeFeed(activeMoodChipId || undefined, {
        history: userTracks,
        likedTracks,
        enableSynthetic: true,
      }),
  });

  useEffect(() => {
    if (feed?.chips && feed.chips.length > 0) {
      setMoodChips(feed.chips);
    }
  }, [feed?.chips]);

  const quickPicks = useMemo(() => feed?.quickPicks || [], [feed?.quickPicks]);
  const shelves = useMemo(() => {
    const base = feed?.shelves || [];
    if (base.length > 0 && userTracks.length > 0) {
      return generateSyntheticShelves(base, {
        history: userTracks,
        likedTracks,
        fallbackSeedTracks: quickPicks,
        enableSynthetic: true,
      });
    }
    return base;
  }, [feed?.shelves, userTracks, likedTracks, quickPicks]);
  const isLoadingFeed = isPending || (isFetching && !feed);

  const handleSelectMoodChip = (chipId: string) => {
    setActiveMoodChipId((prev) => (prev === chipId ? null : chipId));
  };

  const handlePlayTrackWithRadio = async (track: Track) => {
    try {
      await playTrack(track);
      if (track.videoId) {
        const nextRadio = await getNextRadio(track.videoId);
        if (nextRadio && nextRadio.queue && nextRadio.queue.length > 0) {
          const radioQueue = [track, ...nextRadio.queue.filter((t) => t.videoId !== track.videoId)];
          setQueue(radioQueue, 0, false);
        }
      }
    } catch (err) {
      getWebLogger().error({ err }, 'Playback error');
    }
  };

  const getTrackDataWithLiked = useCallback(
    (t: Track): TrackData => ({
      id: t.id || t.videoId,
      title: t.title,
      artist: t.artist,
      artistId: t.artistId,
      album: t.album,
      albumId: t.albumId,
      duration: t.duration,
      thumbnailUrl: t.thumbnail,
      isLiked: isLiked(t.videoId || t.id),
    }),
    [isLiked]
  );

  const isCurrentlyPlaying = playbackState === 'playing';

  return (
    <Box className="relative">
      <AmbientAura intensity={0.2} animated={isCurrentlyPlaying} />

      <Box className="relative z-10 p-6 md:p-8 max-w-7xl mx-auto space-y-10">
        {/* Mood Chips Strip */}
        {moodChips.length > 0 && (
          <Box className="select-none">
            <MoodChipBar
              chips={moodChips}
              activeId={activeMoodChipId}
              onSelectChip={(chip) => handleSelectMoodChip(chip.id)}
              showScrollButtons
            />
          </Box>
        )}

        {/* Onboarding Sync Banner for YouTube & Spotify */}
        <HomeSyncBanner />

        {/* Loading Skeletons */}
        {isLoadingFeed && quickPicks.length === 0 && shelves.length === 0 && (
          <Stack gap="8">
            <Stack gap="3">
              <Skeleton className="h-6 w-48" />
              <Grid cols={4} gap="4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </Grid>
            </Stack>
            <Stack gap="3">
              <Skeleton className="h-6 w-36" />
              <Flex gap="4" className="overflow-hidden">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-44 w-44 rounded-2xl shrink-0" />
                ))}
              </Flex>
            </Stack>
          </Stack>
        )}

        {/* Quick Picks */}
        <HomeQuickPicks
          quickPicks={quickPicks}
          currentTrack={currentTrack}
          isCurrentlyPlaying={isCurrentlyPlaying}
          getTrackDataWithLiked={getTrackDataWithLiked}
          onPlayTrack={handlePlayTrackWithRadio}
          onPause={pause}
          onAddToQueue={addToQueue}
        />

        {/* Dynamic Shelves */}
        <HomeShelves
          shelves={shelves}
          onPlayTrack={handlePlayTrackWithRadio}
        />
      </Box>
    </Box>
  );
}
