import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Flex,
  Stack,
  Text,
} from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { Check, ListMusic, Plus } from 'lucide-react';
import { useLibraryStore } from '../../stores/library';
import { setPendingTrackForNewPlaylist } from './CreatePlaylistDialog';

export interface AddToPlaylistModalProps {
  track: Track | null;
  onClose: () => void;
  onOpenCreate: () => void;
}

export function AddToPlaylistModal({ track, onClose, onOpenCreate }: AddToPlaylistModalProps) {
  const playlists = useLibraryStore((s) => s.playlists);
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist);
  const [addedPlaylistIds, setAddedPlaylistIds] = useState<Set<string>>(new Set());
  const [addingId, setAddingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = Boolean(track);
  const trackId = track?.videoId ?? track?.id ?? null;

  useEffect(() => {
    if (open) {
      setAddedPlaylistIds(new Set());
      setError(null);
    }
  }, [open, trackId]);

  const handleClose = () => {
    setAddedPlaylistIds(new Set());
    setAddingId(null);
    setError(null);
    onClose();
  };

  const handleAdd = async (playlistId: string, playlistName: string) => {
    if (!track || addingId) return;
    setAddingId(playlistId);
    setError(null);
    try {
      const ok = await addTrackToPlaylist(playlistId, track);
      if (ok) {
        setAddedPlaylistIds((prev) => new Set(prev).add(playlistId));
      } else {
        setError(`Could not add this song to "${playlistName}". Check that you are signed in and try again.`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Could not add this song to "${playlistName}". Check your connection and try again.`
      );
    } finally {
      setAddingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add to playlist</DialogTitle>
          <DialogDescription>
            {track ? `Choose a playlist for "${track.title}"` : 'Select a playlist to add this song.'}
          </DialogDescription>
        </DialogHeader>

        <Stack gap="3" className="py-1">
          {error && (
            <Alert variant="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <Button
            variant="secondary"
            size="md"
            fullWidth
            leftIcon={<Plus size={16} />}
            className="justify-start"
            onClick={() => {
              setPendingTrackForNewPlaylist(track);
              handleClose();
              onOpenCreate();
            }}
          >
            Create new playlist
          </Button>

          <Stack gap="1" className="max-h-64 overflow-y-auto pr-1">
            {playlists.length === 0 ? (
              <Box className="py-6 text-center">
                <Text size="sm" color="tertiary">
                  No custom playlists yet. Create one above to get started!
                </Text>
              </Box>
            ) : (
              playlists.map((pl) => {
                const isAdded = addedPlaylistIds.has(pl.id);
                const isLoading = addingId === pl.id;

                return (
                  <Button
                    key={pl.id}
                    variant="ghost"
                    size="md"
                    fullWidth
                    disabled={isAdded || isLoading}
                    onClick={() => void handleAdd(pl.id, pl.name)}
                    className="justify-between items-center px-3 py-2.5 h-auto text-left"
                  >
                    <Flex align="center" gap="3" className="min-w-0 flex-1">
                      <Box className="h-9 w-9 rounded-lg bg-surface-subtle flex items-center justify-center shrink-0 border border-border-subtle text-text-secondary">
                        <ListMusic size={18} />
                      </Box>
                      <Stack gap="0" className="min-w-0 flex-1">
                        <Text size="sm" weight="medium" className="truncate">
                          {pl.name}
                        </Text>
                        <Text size="xs" color="tertiary" className="truncate">
                          {typeof pl.trackCount === 'number'
                            ? `${pl.trackCount} ${pl.trackCount === 1 ? 'song' : 'songs'}`
                            : 'Playlist'}
                        </Text>
                      </Stack>
                    </Flex>

                    {isAdded ? (
                      <Badge variant="success" size="sm" className="shrink-0">
                        <Check size={12} className="mr-1 inline" /> Added
                      </Badge>
                    ) : isLoading ? (
                      <Badge variant="neutral" size="sm" className="shrink-0">
                        Adding...
                      </Badge>
                    ) : (
                      <Plus size={16} className="text-text-tertiary shrink-0" />
                    )}
                  </Button>
                );
              })
            )}
          </Stack>
        </Stack>

        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
