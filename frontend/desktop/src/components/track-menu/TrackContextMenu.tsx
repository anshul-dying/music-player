import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  useToast,
} from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { Heart, ListEnd, ListPlus, ListVideo, MoreHorizontal, Share2, Trash2 } from 'lucide-react';
import { useLibraryStore } from '../../stores/library';
import { usePlayerStore } from '../../stores/player';

export interface TrackMenuItemsProps {
  track: Track;
  onAddToPlaylist?: (track: Track) => void;
  onRemoveFromPlaylist?: (videoId: string) => void;
}

/** Returns DropdownMenuItem entries for TrackTable's renderActions or TrackContextMenu. */
export function TrackMenuItems({ track, onAddToPlaylist, onRemoveFromPlaylist }: TrackMenuItemsProps) {
  const { toast } = useToast();
  const isLiked = useLibraryStore((s) => s.isLiked(track.videoId || track.id));
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const { playNext, addToQueue } = usePlayerStore.getState();

  const handleLike = async () => {
    const liked = await toggleLike(track);
    toast({
      title: liked ? 'Added to Liked Music' : 'Removed from Liked Music',
      description: track.title,
      variant: 'success',
    });
  };

  const handleShare = async () => {
    const url = `https://music.youtube.com/watch?v=${encodeURIComponent(track.videoId || track.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Link copied', description: track.title, variant: 'success' });
    } catch {
      toast({ title: 'Could not copy link', variant: 'error' });
    }
  };

  return (
    <>
      <DropdownMenuItem
        onSelect={() => {
          playNext(track);
          toast({ title: 'Playing next', description: track.title, variant: 'success' });
        }}
      >
        <ListVideo size={14} className="mr-2" />
        Play next
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={() => {
          addToQueue(track);
          toast({ title: 'Added to queue', description: track.title, variant: 'success' });
        }}
      >
        <ListEnd size={14} className="mr-2" />
        Add to queue
      </DropdownMenuItem>
      {onAddToPlaylist && (
        <DropdownMenuItem onSelect={() => onAddToPlaylist(track)}>
          <ListPlus size={14} className="mr-2" />
          Add to playlist
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => void handleLike()}>
        <Heart size={14} className={`mr-2 ${isLiked ? 'fill-status-success text-status-success' : ''}`} />
        {isLiked ? 'Unlike' : 'Like'}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => void handleShare()}>
        <Share2 size={14} className="mr-2" />
        Share
      </DropdownMenuItem>
      {onRemoveFromPlaylist && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-status-error"
            onSelect={() => onRemoveFromPlaylist(track.videoId || track.id)}
          >
            <Trash2 size={14} className="mr-2" />
            Remove from this playlist
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}

export function TrackContextMenu(props: TrackMenuItemsProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton
          aria-label={`More actions for ${props.track.title}`}
          variant="ghost"
          size="xs"
          shape="circle"
          icon={<MoreHorizontal size={16} />}
          onClick={(e) => e.stopPropagation()}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <TrackMenuItems {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
