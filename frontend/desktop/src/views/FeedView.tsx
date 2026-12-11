import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AmbientAura,
  Button,
  Flex,
  Heading,
  MoodChipBar,
  PageHeader,
  QuickPickRow,
  QuickPicksColumn,
  QuickPicksGrid,
  Skeleton,
  Stack,
  Text,
} from '@mp/dying';
import { generateSyntheticShelves, type Track } from '@mp/player-core/native';
import { Play } from 'lucide-react';
import { engine } from '../lib/engine';
import { toTrackData } from '../lib/mappers';
import { useLibraryStore } from '../stores/library';
import { useModalStore } from '../stores/modals';
import { routeForBrowseId, useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { QueryState } from '../components/QueryState';
import { ShelfRow } from '../components/ShelfRow';
import { TrackContextMenu } from '../components/track-menu/TrackContextMenu';
import { HomeSyncBanner } from '../components/HomeSyncBanner';

function FeedSkeleton() {
  return (
    <Stack gap="8">
      <Stack gap="4">
        <Skeleton className="h-6 w-40" />
        <QuickPicksGrid columns={4}>
          {Array.from({ length: 4 }).map((_, col) => (
            <QuickPicksColumn key={col}>
              {Array.from({ length: 4 }).map((__, row) => (
                <Skeleton key={row} className="h-14 w-full rounded-xl" />
              ))}
            </QuickPicksColumn>
          ))}
        </QuickPicksGrid>
      </Stack>
      <Stack gap="4">
        <Skeleton className="h-6 w-48" />
        <Flex gap="4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-44 rounded-2xl shrink-0" />
          ))}
        </Flex>
      </Stack>
    </Stack>
  );
}

export function FeedView({ feed }: { feed: 'home' | 'explore' }) {
  const [activeChipId, setActiveChipId] = useState<string | null>(feed === 'explore' ? 'all' : null);
  const [activeParams, setActiveParams] = useState<string | null>(null);
  const [cachedChips, setCachedChips] = useState<{ id: string; title: string; params?: string }[]>([]);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.playbackState === 'playing');
  const { playTracks, playWithRadio, addToQueue, togglePlay } = usePlayerStore.getState();
  const likedTracks = useLibraryStore((s) => s.likedTracks);
  const history = useLibraryStore((s) => s.history);
  const setAddToPlaylistTrack = useModalStore((s) => s.setAddToPlaylistTrack);
  const navigate = useNavStore((s) => s.navigate);

  const userTracks = useMemo<Track[]>(() => {
    const seen = new Set<string>();
    const fromHistory: Track[] = [];
    for (const h of history) {
      if (seen.has(h.videoId)) continue;
      seen.add(h.videoId);
      fromHistory.push({
        id: h.videoId,
        videoId: h.videoId,
        title: h.title || 'Unknown Track',
        artist: h.artist || 'Unknown Artist',
        thumbnail: h.albumArt || '',
        duration: h.durationSec ?? 0,
      });
    }
    return fromHistory.length > 0 ? fromHistory : likedTracks;
  }, [history, likedTracks]);

  const query = useQuery({
    queryKey: ['feed', feed, activeParams, feed === 'home' ? userTracks.length : 0],
    queryFn: () => {
      if (activeParams) {
        return engine.getHomeFeed(
          activeParams,
          feed === 'home' ? { history: userTracks, likedTracks, enableSynthetic: true } : undefined,
        );
      }
      return feed === 'home'
        ? engine.getHomeFeed(undefined, { history: userTracks, likedTracks, enableSynthetic: true })
        : engine.getExploreFeed();
    },
  });

  useEffect(() => {
    if (query.data?.chips && query.data.chips.length > 0) {
      setCachedChips(query.data.chips);
    }
  }, [query.data?.chips]);

  const likedIds = useMemo(() => new Set(likedTracks.map((t) => t.videoId || t.id)), [likedTracks]);

  const handlePlay = (track: Track, list: Track[], index: number) => {
    const id = track.videoId || track.id;
    if ((currentTrack?.videoId || currentTrack?.id) === id) {
      void togglePlay();
      return;
    }
    if (feed === 'explore') {
      void playTracks(list, index);
    } else {
      void playWithRadio(track);
    }
  };

  return (
    <Stack gap="8">
      {feed === 'home' && <AmbientAura intensity={0.2} animated={isPlaying} />}
      {feed === 'explore' && <PageHeader title="Explore" kicker="Discover New Music" />}

      {cachedChips.length > 0 && (
        <MoodChipBar
          showScrollButtons
          chips={cachedChips.map((c) => ({ id: c.id, label: c.title }))}
          activeId={activeChipId ?? undefined}
          onSelectChip={(chip) => {
            const nextId = activeChipId === chip.id ? null : chip.id;
            setActiveChipId(nextId);
            const found = cachedChips.find((c) => c.id === nextId);
            setActiveParams(found?.params ?? null);
          }}
        />
      )}

      {feed === 'home' && <HomeSyncBanner />}

      <QueryState
        {...query}
        loadingFallback={<FeedSkeleton />}
        onRetry={() => void query.refetch()}
        onGoHome={() => navigate({ name: 'home' })}
      >
        {(data) => {
          const fallbackPicks: Track[] =
            feed === 'home' && userTracks.length > 0
              ? userTracks
              : data.shelves
                  .flatMap((s) => s.items)
                  .filter((item) => Boolean(item.videoId))
                  .map((item) => ({
                    id: item.videoId!,
                    videoId: item.videoId!,
                    title: item.title,
                    artist: item.subtitle?.split('•')[0]?.trim() || 'Unknown Artist',
                    duration: 0,
                    thumbnail: item.thumbnail,
                  }));
          const picks = (data.quickPicks.length > 0 ? data.quickPicks : fallbackPicks).slice(0, 16);
          const shelves =
            feed === 'home' && data.shelves.length > 0 && userTracks.length > 0
              ? generateSyntheticShelves(data.shelves, {
                  history: userTracks,
                  likedTracks,
                  fallbackSeedTracks: picks,
                  enableSynthetic: true,
                })
              : data.shelves;
          const clusters: Track[][] = [];
          for (let i = 0; i < picks.length && clusters.length < 4; i += 4) {
            clusters.push(picks.slice(i, i + 4));
          }

          return (
            <Stack gap="10">
              {picks.length > 0 && (
                <Stack gap="4">
                  <Flex justify="between" align="end">
                    <Stack gap="1">
                      {feed === 'home' && (
                        <Text variant="kicker" size="xs">
                          START RADIO FROM A SONG
                        </Text>
                      )}
                      <Heading level={2} size="h2" className="tracking-tight">
                        {feed === 'explore' ? 'Trending & Recommended' : 'Quick picks'}
                      </Heading>
                    </Stack>
                    {feed === 'home' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="rounded-full text-xs font-semibold px-4 hover:scale-105 active:scale-95 transition-all shadow-sm"
                        leftIcon={<Play size={12} className="fill-current" />}
                        onClick={() => picks[0] && handlePlay(picks[0], picks, 0)}
                      >
                        Play all
                      </Button>
                    )}
                  </Flex>

                  <QuickPicksGrid columns={4}>
                    {clusters.map((cluster, colIdx) => (
                      <QuickPicksColumn key={colIdx}>
                        {cluster.map((track, rowIdx) => {
                          const flatIndex = colIdx * 4 + rowIdx;
                          const trackKey = track.videoId || track.id;
                          const isActive = (currentTrack?.videoId || currentTrack?.id) === trackKey;
                          return (
                            <QuickPickRow
                              key={trackKey}
                              track={{ ...toTrackData(track), isLiked: likedIds.has(trackKey) }}
                              isActive={isActive}
                              isPlaying={isActive && isPlaying}
                              onPlay={() => handlePlay(track, picks, flatIndex)}
                              onPause={() => void togglePlay()}
                              onSelect={() => handlePlay(track, picks, flatIndex)}
                              onQueue={() => addToQueue(track)}
                              actions={<TrackContextMenu track={track} onAddToPlaylist={setAddToPlaylistTrack} />}
                              onArtistClick={(_artist, artistId) => {
                                const r = artistId ? routeForBrowseId(artistId) : null;
                                if (r) navigate(r);
                              }}
                              onAlbumClick={(_album, albumId) => {
                                const r = albumId ? routeForBrowseId(albumId) : null;
                                if (r) navigate(r);
                              }}
                            />
                          );
                        })}
                      </QuickPicksColumn>
                    ))}
                  </QuickPicksGrid>
                </Stack>
              )}

              {shelves.map((shelf) => (
                <ShelfRow key={shelf.id} title={shelf.title} items={shelf.items} />
              ))}
            </Stack>
          );
        }}
      </QueryState>
    </Stack>
  );
}
