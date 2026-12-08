'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
  useToast,
} from '@mp/dying';
import { Trash2 } from 'lucide-react';
import { useLibraryStore } from '@/stores/libraryStore';

export interface DeletePlaylistDialogProps {
  playlist: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export const DeletePlaylistDialog: React.FC<DeletePlaylistDialogProps> = ({
  playlist,
  open,
  onOpenChange,
  onDeleted,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const { toast } = useToast();

  const handleConfirm = async () => {
    if (!playlist || isDeleting) return;
    setIsDeleting(true);
    try {
      const ok = await deletePlaylist(playlist.id);
      if (!ok) {
        toast({
          title: 'Failed to delete playlist',
          description: 'Please try again.',
          variant: 'error',
        });
        return;
      }
      toast({
        title: 'Playlist deleted',
        description: `"${playlist.name}" has been removed from your library.`,
        variant: 'success',
      });
      onOpenChange(false);
      onDeleted?.();
    } catch (err: any) {
      toast({
        title: 'Failed to delete playlist',
        description: err?.message || 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md select-none">
        <DialogHeader>
          <DialogTitle>Delete Playlist</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete &ldquo;{playlist?.name || 'this playlist'}&rdquo;? This
            action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            leftIcon={<Trash2 size={15} />}
            isLoading={isDeleting}
            disabled={isDeleting}
            onClick={handleConfirm}
          >
            Delete Playlist
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
