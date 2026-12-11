import { useState } from 'react';
import {
  Badge, Box, Button, Card, CardContent, Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, EmptyState, Flex, Grid, Heading,
  IconButton, PageHeader, Stack, Text, useToast,
} from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { Heart, History, Library, ListMusic, Play, Plus, Share2, Sparkles, Trash2 } from 'lucide-react';
import { API_BASE_URL } from '../lib/authClient';
import { useAuthStore } from '../stores/auth';
import { type CloudPlaylist, useLibraryStore } from '../stores/library';
import { useModalStore } from '../stores/modals';
import { useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { useSpotifyImportStore } from '../stores/spotifyImport';
import { TrackList } from '../components/TrackList';

export function LibraryView() {
  const { toast } = useToast();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { likedTracks, playlists, history, deletePlaylist } = useLibraryStore();
  const navigate = useNavStore((s) => s.navigate);
  const playTracks = usePlayerStore((s) => s.playTracks);
  const { setCreatePlaylistOpen, setSpotifyImportOpen } = useModalStore.getState();
  const spotifyJob = useSpotifyImportStore((s) => s.activeJob);
  const isSpotifyRunning = spotifyJob?.status === 'queued' || spotifyJob?.status === 'running';

  const [playlistToDelete, setPlaylistToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSharePlaylist = async (pl: CloudPlaylist) => {
    const ytId = pl.ytPlaylistId?.startsWith('VL') ? pl.ytPlaylistId.slice(2) : pl.ytPlaylistId;
    const url =
      pl.source === 'youtube' && ytId
        ? `https://music.youtube.com/playlist?list=${encodeURIComponent(ytId)}`
        : `${API_BASE_URL}/api/playlists/${encodeURIComponent(pl.id)}/public`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Link copied', description: pl.name, variant: 'success' });
    } catch {
      toast({ title: 'Could not copy link', variant: 'error' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!playlistToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deletePlaylist(playlistToDelete.id);
      toast({
        title: 'Playlist deleted',
        description: `"${playlistToDelete.name}" has been removed from your library.`,
        variant: 'success',
      });
      setPlaylistToDelete(null);
    } catch (err) {
      toast({
        title: 'Failed to delete playlist',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const historyTracks: Track[] = [];
  const seen = new Set<string>();
  for (const h of history) {
    if (seen.has(h.videoId)) continue;
    seen.add(h.videoId);
    historyTracks.push({
      id: h.videoId,
      videoId: h.videoId,
      title: h.title || 'Unknown Track',
      artist: h.artist || 'Unknown Artist',
      thumbnail: h.albumArt || '',
      duration: h.durationSec ?? 0,
    });
  }

  return (
    <Stack gap="10">
      <Flex justify="between" align="end" className="flex-wrap gap-4">
        <PageHeader title="Library" kicker="Your Music" />
        <Flex gap="2">
          <Button
            variant="glass"
            size="sm"
            leftIcon={<Sparkles size={14} />}
            onClick={() => setSpotifyImportOpen(true)}
          >
            <Flex align="center" gap="2">
              <span>Import Spotify</span>
              {isSpotifyRunning && (
                <Badge variant="info" size="xs">
                  {Math.round((spotifyJob?.progress ?? 0) * 100)}%
                </Badge>
              )}
            </Flex>
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus size={14} />}
            onClick={() => (isAuthenticated ? setCreatePlaylistOpen(true) : navigate({ name: 'login' }))}
          >
            New Playlist
          </Button>
        </Flex>
      </Flex>

      <Grid cols={3} gap="4" className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <Card
          variant="elevated"
          className="group relative h-44 sm:h-48 overflow-hidden cursor-pointer bg-gradient-to-br from-rose-600/80 via-pink-600/60 to-amber-500/40 border-border-subtle"
          onClick={() => navigate({ name: 'cloud-playlist', id: 'liked' })}
        >
          <CardContent className="flex h-full flex-col justify-between p-5">
            <Flex justify="between" align="start">
              <Heart className="h-8 w-8 text-text-primary fill-current" />
              {likedTracks.length > 0 && (
                <IconButton
                  aria-label="Play Liked Music"
                  variant="primary"
                  size="md"
                  shape="circle"
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shadow-lg"
                  icon={<Play size={16} className="fill-current" />}
                  onClick={(e) => {
                    e.stopPropagation();
                    void playTracks(likedTracks, 0);
                  }}
                />
              )}
            </Flex>
            <Stack gap="0">
              <Heading level={2} size="h3">
                Liked Music
              </Heading>
              <Text size="xs" color="secondary">
                {likedTracks.length} {likedTracks.length === 1 ? 'song' : 'songs'}
              </Text>
            </Stack>
          </CardContent>
        </Card>
      </Grid>

      <Stack gap="4">
        <Heading level={2} size="h3">
          Playlists
        </Heading>
        {playlists.length === 0 ? (
          <EmptyState
            icon={<ListMusic size={28} className="text-text-tertiary" />}
            title="No Playlists Found"
            description="Create a playlist or import your playlists from Spotify."
            actionSlot={
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={() => (isAuthenticated ? setCreatePlaylistOpen(true) : navigate({ name: 'login' }))}
              >
                Create Playlist
              </Button>
            }
          />
        ) : (
          <Grid cols={3} gap="4" className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {playlists.map((pl) => (
              <Card
                key={pl.id}
                variant="glass"
                className="group cursor-pointer hover:border-border-focus transition-colors"
                onClick={() => navigate({ name: 'cloud-playlist', id: pl.id })}
              >
                <CardContent className="p-4">
                  <Flex justify="between" align="start" gap="2">
                    <Flex align="center" gap="3" className="min-w-0 flex-1">
                      {pl.coverArt ? (
                        <img src={pl.coverArt} alt={pl.name} className="h-12 w-12 rounded-lg object-cover shrink-0" />
                      ) : (
                        <Box className="flex h-12 w-12 items-center justify-center rounded-lg bg-surface shrink-0">
                          <ListMusic className="h-6 w-6 text-text-secondary" />
                        </Box>
                      )}
                      <Stack gap="0" className="min-w-0">
                        <Text size="base" weight="semibold" className="truncate">
                          {pl.name}
                        </Text>
                        <Text size="xs" color="secondary">
                          {pl.trackCount} {pl.trackCount === 1 ? 'song' : 'songs'}
                        </Text>
                      </Stack>
                    </Flex>
                    <Flex align="center" gap="1" className="shrink-0">
                      <IconButton
                        aria-label={`Share ${pl.name}`}
                        variant="ghost"
                        size="sm"
                        className="text-text-tertiary hover:text-text-primary opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                        icon={<Share2 size={14} />}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleSharePlaylist(pl);
                        }}
                      />
                      {pl.source !== 'youtube' && (
                        <IconButton
                          aria-label={`Delete ${pl.name}`}
                          variant="ghost"
                          size="sm"
                          className="text-text-tertiary hover:text-status-error opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                          icon={<Trash2 size={14} />}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlaylistToDelete({ id: pl.id, name: pl.name });
                          }}
                        />
                      )}
                    </Flex>
                  </Flex>
                </CardContent>
              </Card>
            ))}
          </Grid>
        )}
      </Stack>

      {!isAuthenticated && (
        <EmptyState
          icon={<Library size={32} className="text-text-tertiary" />}
          title="Sign in for Cloud Sync"
          description="Your liked songs are saved locally. Sign in to sync playlists and listening history across devices."
          actionSlot={
            <Button variant="primary" size="sm" onClick={() => navigate({ name: 'login' })}>
              Sign In
            </Button>
          }
        />
      )}

      {isAuthenticated && (
        <Stack gap="4">
          <Flex align="center" gap="2">
            <History size={18} className="text-text-secondary" />
            <Heading level={2} size="h3">
              Recently Played
            </Heading>
          </Flex>
          {historyTracks.length > 0 ? (
            <TrackList tracks={historyTracks.slice(0, 20)} radioOnPlay />
          ) : (
            <EmptyState
              icon={<History size={28} className="text-text-tertiary" />}
              title="Nothing Played Yet"
              description="Songs you play will appear here so you can jump back in."
            />
          )}
        </Stack>
      )}
      <Dialog open={playlistToDelete !== null} onOpenChange={(open) => !open && setPlaylistToDelete(null)}>
        <DialogContent className="max-w-md select-none">
          <DialogHeader>
            <DialogTitle>Delete Playlist</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{playlistToDelete?.name || 'this playlist'}&rdquo;? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPlaylistToDelete(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              leftIcon={<Trash2 size={15} />}
              isLoading={isDeleting}
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              Delete Playlist
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
