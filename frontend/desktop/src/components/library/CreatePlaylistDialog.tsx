import { useState, type FormEvent } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Form,
  FormField,
  Input,
  useToast,
} from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { useLibraryStore } from '../../stores/library';
import { useNavStore } from '../../stores/nav';

let pendingTrackForNewPlaylist: Track | null = null;

/** Stores a track picked in AddToPlaylistModal so CreatePlaylistDialog can auto-add it. */
export function setPendingTrackForNewPlaylist(track: Track | null) {
  pendingTrackForNewPlaylist = track;
}

export interface CreatePlaylistDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (playlistId: string) => void;
}

export function CreatePlaylistDialog({ open, onOpenChange, onCreated }: CreatePlaylistDialogProps) {
  const { toast } = useToast();
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist);
  const navigate = useNavStore((s) => s.navigate);
  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      pendingTrackForNewPlaylist = null;
      setName('');
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setIsSaving(true);
    try {
      const created = await createPlaylist(trimmed);
      if (created) {
        const pendingTrack = pendingTrackForNewPlaylist;
        pendingTrackForNewPlaylist = null;
        if (pendingTrack) {
          await addTrackToPlaylist(created.id, pendingTrack);
        }
        setName('');
        onOpenChange(false);
        toast({
          title: 'Playlist created',
          description: pendingTrack ? `${trimmed} · Added ${pendingTrack.title}` : trimmed,
          variant: 'success',
        });
        if (onCreated) onCreated(created.id);
        navigate({ name: 'cloud-playlist', id: created.id });
      }
    } catch (err) {
      toast({
        title: 'Could not create playlist',
        description: err instanceof Error ? err.message : 'Please sign in first.',
        variant: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>New playlist</DialogTitle>
          <DialogDescription>Create a cloud playlist synced to your GaneGan account.</DialogDescription>
        </DialogHeader>
        <Form onSubmit={handleSubmit}>
          <FormField label="Title" id="desktop-create-playlist-name" required>
            <Input
              id="desktop-create-playlist-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My playlist #1"
              autoFocus
              disabled={isSaving}
              required
            />
          </FormField>
          <DialogFooter className="mt-4">
            <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSaving} disabled={!name.trim() || isSaving}>
              Create
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
