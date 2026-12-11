import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Flex,
  Heading,
  IconButton,
  Skeleton,
  Stack,
  Text,
  getHighResArtworkUrl,
  useToast,
} from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { Heart, ListMusic, Pause, Play, Share2, Shuffle, Trash2 } from 'lucide-react';
import { API_BASE_URL } from '../lib/authClient';
import { useLibraryStore } from '../stores/library';
import { useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { QueryState } from '../components/QueryState';
import { TrackList } from '../components/TrackList';

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface PlaylistHeroProps {
  title: string;
  description?: string;
  coverUrl?: string;
  isLikedPlaylist: boolean;
  trackCount: number;
  isPlaying: boolean;
  playLabel: string;
  onPlay?: () => void;
  onShuffle?: () => void;
  onShare?: () => void;
  onDelete?: () => void;
}

function PlaylistHero(props: PlaylistHeroProps) {
  const { title, description, coverUrl, isLikedPlaylist, trackCount, isPlaying, playLabel, onPlay, onShuffle, onShare, onDelete } = props;
  const [imgError, setImgError] = useState(false);

  useEffect(() => setImgError(false), [coverUrl]);

  return (
    <Flex gap="6" className="flex-col sm:flex-row items-center sm:items-end mb-6 pb-8 border-b border-border-subtle">
      <Box className="relative w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64 rounded-2xl overflow-hidden border border-border-subtle bg-surface shrink-0 shadow-2xl flex items-center justify-center">
        {coverUrl && !imgError ? (
          <img src={getHighResArtworkUrl(coverUrl, 544)} alt={title} onError={() => setImgError(true)} className="w-full h-full object-cover" />
        ) : isLikedPlaylist ? (
          <Box className="w-full h-full bg-gradient-to-tr from-rose-600 via-pink-600 to-amber-500 flex items-center justify-center">
            <Heart size={64} className="text-white fill-white shadow-xl" />
          </Box>
        ) : (
          <Flex align="center" justify="center" className="w-full h-full text-text-tertiary">
            <ListMusic size={48} />
          </Flex>
        )}
      </Box>

      <Stack gap="3" className="min-w-0 flex-1 text-center sm:text-left">
        <Badge variant="glass" className="w-fit self-center sm:self-start">PLAYLIST</Badge>
        <Heading level={1} className="text-2xl sm:text-4xl md:text-5xl font-black text-text-primary tracking-tight">
          {title}
        </Heading>
        {description && <Text size="sm" className="text-text-secondary max-w-2xl">{description}</Text>}
        <Text variant="secondary" size="sm">
          {trackCount} {trackCount === 1 ? 'song' : 'songs'}
        </Text>
        {(onPlay || onShuffle || onShare || onDelete) && (
          <Flex align="center" gap="3" className="pt-3 justify-center sm:justify-start flex-wrap">
            {onPlay && (
              <Button
                variant="primary"
                size="lg"
                className="rounded-full font-bold px-7 shadow-xl shadow-white/10 hover:scale-105 active:scale-95 transition-all"
                leftIcon={isPlaying ? <Pause size={18} className="fill-current" /> : <Play size={18} className="fill-current ml-0.5" />}
                onClick={onPlay}
              >
                {isPlaying ? 'Pause' : playLabel}
              </Button>
            )}
            {onShuffle && (
              <Button
                variant="glass"
                size="lg"
                className="rounded-full font-semibold px-5 hover:scale-105 active:scale-95 transition-all"
                leftIcon={<Shuffle size={18} />}
                onClick={onShuffle}
              >
                Shuffle
              </Button>
            )}
            {onShare && (
              <IconButton aria-label="Share playlist" variant="glass" shape="circle" size="lg" icon={<Share2 size={19} />} onClick={onShare} />
            )}
            {onDelete && (
              <IconButton
                aria-label="Delete playlist"
                variant="glass"
                shape="circle"
                size="lg"
                className="text-status-error hover:bg-status-error/10"
                icon={<Trash2 size={18} />}
                onClick={onDelete}
              />
            )}
          </Flex>
        )}
      </Stack>
    </Flex>
  );
}

export function CloudPlaylistView({ id }: { id: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavStore((s) => s.navigate);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playbackState = usePlayerStore((s) => s.playbackState);
  const { playTracks, togglePlay } = usePlayerStore.getState();

  const likedTracks = useLibraryStore((s) => s.likedTracks);
  const { fetchPlaylistTracks, deletePlaylist, removeTrackFromPlaylist } = useLibraryStore.getState();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const query = useQuery({
    queryKey: ['cloud-playlist', id],
    queryFn: () => fetchPlaylistTracks(id),
    enabled: id !== 'liked',
  });

  const renderTracks = (tracks: Track[], playlistId?: string) => (
    <TrackList
      tracks={tracks}
      onRemoveFromPlaylist={
        playlistId
          ? async (videoId) => {
              await removeTrackFromPlaylist(playlistId, videoId);
              await queryClient.invalidateQueries({ queryKey: ['cloud-playlist', playlistId] });
              toast({ title: 'Removed from playlist', variant: 'success' });
            }
          : undefined
      }
      emptyFallback={
        <EmptyState
          icon={<Heart size={28} className="text-text-tertiary" />}
          title="No songs yet"
          description="Like songs or use the track menu to add songs here."
        />
      }
    />
  );

  if (id === 'liked') {
    const isActive = Boolean(currentTrack && likedTracks.some((t) => t.videoId === currentTrack.videoId));
    return (
      <Stack gap="6">
        <PlaylistHero
          title="Liked Songs"
          isLikedPlaylist
          trackCount={likedTracks.length}
          isPlaying={isActive && playbackState === 'playing'}
          playLabel="Play liked"
          onPlay={likedTracks.length ? () => (isActive ? togglePlay() : playTracks(likedTracks, 0)) : undefined}
          onShuffle={likedTracks.length ? () => playTracks(shuffled(likedTracks), 0) : undefined}
        />
        {renderTracks(likedTracks)}
      </Stack>
    );
  }

  return (
    <QueryState
      {...query}
      loadingFallback={
        <Stack gap="6">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </Stack>
      }
      onRetry={() => void query.refetch()}
      onGoHome={() => navigate({ name: 'home' })}
    >
      {(data) => {
        if (!data) {
          return <EmptyState title="Playlist not found" />;
        }
        const { playlist, tracks } = data;
        const isActive = Boolean(currentTrack && tracks.some((t) => t.videoId === currentTrack.videoId));
        return (
          <Stack gap="6">
            <PlaylistHero
              title={playlist.name}
              description={playlist.description || undefined}
              coverUrl={playlist.coverArt || tracks[0]?.thumbnail}
              isLikedPlaylist={false}
              trackCount={tracks.length}
              isPlaying={isActive && playbackState === 'playing'}
              playLabel="Play playlist"
              onPlay={tracks.length ? () => (isActive ? togglePlay() : playTracks(tracks, 0)) : undefined}
              onShuffle={tracks.length ? () => playTracks(shuffled(tracks), 0) : undefined}
              onShare={async () => {
                try {
                  await navigator.clipboard.writeText(`${API_BASE_URL}/api/playlists/${encodeURIComponent(id)}/public`);
                  toast({ title: 'Share link copied', description: playlist.name, variant: 'success' });
                } catch {
                  toast({ title: 'Could not copy link', variant: 'error' });
                }
              }}
              onDelete={() => setDeleteOpen(true)}
            />
            {renderTracks(tracks, id)}

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle>Delete Playlist</DialogTitle>
                  <DialogDescription>
                    Are you sure you want to delete &ldquo;{playlist.name}&rdquo;? This cannot be undone.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    isLoading={isDeleting}
                    onClick={async () => {
                      setIsDeleting(true);
                      try {
                        await deletePlaylist(id);
                        setDeleteOpen(false);
                        toast({ title: 'Playlist deleted', description: playlist.name, variant: 'success' });
                        navigate({ name: 'library' });
                      } finally {
                        setIsDeleting(false);
                      }
                    }}
                  >
                    Delete
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </Stack>
        );
      }}
    </QueryState>
  );
}
