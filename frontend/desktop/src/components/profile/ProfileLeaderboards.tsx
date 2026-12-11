import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Flex,
  Grid,
  Stack,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  TrackTable,
} from '@mp/dying';
import type { ProfileStatsResponse } from '@mp/api-contract';
import type { Track } from '@mp/player-core/native';
import { Disc3, Music2, Play, Users } from 'lucide-react';
import { toTrackData } from '../../lib/mappers';
import { useLibraryStore } from '../../stores/library';
import { usePlayerStore } from '../../stores/player';
import { formatHours } from './ProfileHeader';

export interface ProfileLeaderboardsProps {
  stats: ProfileStatsResponse;
}

export function ProfileLeaderboards({ stats }: ProfileLeaderboardsProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playbackState = usePlayerStore((s) => s.playbackState);
  const { playTracks, togglePlay } = usePlayerStore.getState();
  const likedTracks = useLibraryStore((s) => s.likedTracks);

  if (stats.totalStreams === 0) {
    return (
      <EmptyState
        icon={<Music2 className="h-10 w-10 text-text-tertiary" />}
        title="No listening data in this range"
        description="Play a few songs and your top tracks, artists, and albums will appear here."
      />
    );
  }

  const likedIds = new Set(likedTracks.map((t) => t.videoId || t.id));
  const playerTracks: Track[] = stats.topTracks.map((t) => ({
    id: t.videoId,
    videoId: t.videoId,
    title: t.title,
    artist: t.artist,
    album: t.album ?? undefined,
    thumbnail: t.albumArt ?? '',
    duration: Math.round(t.totalMs / Math.max(1, t.plays) / 1000),
  }));

  const currentId = currentTrack?.videoId || currentTrack?.id || null;

  return (
    <Stack gap="4">
      <Flex justify="between" align="center" wrap="wrap" gap="2">
        <Text size="sm" color="secondary">
          Leaderboards
        </Text>
        {playerTracks.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            className="rounded-full"
            leftIcon={<Play size={14} className="fill-current" />}
            onClick={() => void playTracks(playerTracks, 0)}
          >
            Play Top Mix
          </Button>
        )}
      </Flex>

      <Tabs defaultValue="tracks" variant="underline">
        <TabsList>
          <TabsTrigger value="tracks">Top Tracks ({stats.topTracks.length})</TabsTrigger>
          <TabsTrigger value="artists">Top Artists ({stats.topArtists.length})</TabsTrigger>
          <TabsTrigger value="albums">Top Albums ({stats.topAlbums.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tracks" className="pt-4">
          <TrackTable
            tracks={playerTracks.map((t) => ({ ...toTrackData(t), isLiked: likedIds.has(t.videoId) }))}
            currentTrackId={currentId}
            isPlaying={playbackState === 'playing'}
            onTrackSelect={(td) => {
              if (currentId === td.id) void togglePlay();
              else {
                const idx = playerTracks.findIndex((p) => p.videoId === td.id);
                if (idx >= 0) void playTracks(playerTracks, idx);
              }
            }}
            onTrackPlay={(td) => {
              if (currentId === td.id) void togglePlay();
              else {
                const idx = playerTracks.findIndex((p) => p.videoId === td.id);
                if (idx >= 0) void playTracks(playerTracks, idx);
              }
            }}
            onTrackPause={() => void togglePlay()}
          />
        </TabsContent>

        <TabsContent value="artists" className="pt-4">
          <Grid cols={3} gap="4" className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {stats.topArtists.map((a, idx) => (
              <Card key={a.artist} variant="glass">
                <CardContent className="p-4">
                  <Flex align="center" justify="between" gap="3">
                    <Flex align="center" gap="3" className="min-w-0">
                      <Avatar fallback={a.artist.slice(0, 2).toUpperCase()} size="sm" />
                      <Stack gap="0" className="min-w-0">
                        <Text size="sm" weight="semibold" className="truncate">
                          {idx + 1}. {a.artist}
                        </Text>
                        <Text size="xs" color="secondary">
                          {formatHours(Math.round(a.totalMs / 1000))} · {a.trackCount} tracks
                        </Text>
                      </Stack>
                    </Flex>
                    <Badge variant="glass" size="sm">
                      <Users size={11} className="mr-1" />
                      {a.plays}
                    </Badge>
                  </Flex>
                </CardContent>
              </Card>
            ))}
          </Grid>
        </TabsContent>

        <TabsContent value="albums" className="pt-4">
          <Grid cols={3} gap="4" className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {stats.topAlbums.map((al) => (
              <Card key={`${al.album}-${al.artist}`} variant="glass">
                <CardContent className="p-4">
                  <Flex align="center" justify="between" gap="3">
                    <Flex align="center" gap="3" className="min-w-0">
                      {al.albumArt ? (
                        <img
                          src={al.albumArt}
                          alt={al.album}
                          className="h-10 w-10 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <Disc3 className="h-8 w-8 text-text-tertiary shrink-0" />
                      )}
                      <Stack gap="0" className="min-w-0">
                        <Text size="sm" weight="semibold" className="truncate">{al.album}</Text>
                        <Text size="xs" color="secondary" className="truncate">
                          {al.artist} · {formatHours(Math.round(al.totalMs / 1000))}
                        </Text>
                      </Stack>
                    </Flex>
                    <Badge variant="glass" size="sm">{al.plays} plays</Badge>
                  </Flex>
                </CardContent>
              </Card>
            ))}
          </Grid>
        </TabsContent>
      </Tabs>
    </Stack>
  );
}
