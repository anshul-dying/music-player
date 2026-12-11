import { FloatingPlayerPill, useToast } from '@mp/dying';
import { useLibraryStore } from '../stores/library';
import { useModalStore } from '../stores/modals';
import { routeForBrowseId, useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';

export interface PlayerDockProps {
  showQueue: boolean;
  onQueueToggle: () => void;
}

export function PlayerDock(_props: PlayerDockProps) {
  const { toast } = useToast();
  const s = usePlayerStore();
  const navigate = useNavStore((n) => n.navigate);
  const track = s.currentTrack;

  const isLiked = useLibraryStore((lib) => (track ? lib.isLiked(track.videoId || track.id) : false));
  const toggleLike = useLibraryStore((lib) => lib.toggleLike);
  const nowPlayingOpen = useModalStore((m) => m.nowPlayingOpen);
  const nowPlayingTab = useModalStore((m) => m.nowPlayingTab);
  const { openNowPlaying, closeNowPlaying, setAddToPlaylistTrack, setPlaybackOptionsOpen } =
    useModalStore.getState();

  if (!track) return null;

  const handleToggleLike = async () => {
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
    <FloatingPlayerPill
      title={track.title}
      artist={track.artist}
      album={track.album}
      artworkUrl={track.thumbnail}
      isPlaying={s.playbackState === 'playing'}
      currentTime={s.currentTime}
      duration={s.duration || track.duration || 0}
      volume={s.volume}
      isMuted={s.isMuted}
      isShuffle={s.isShuffle}
      repeatMode={s.repeatMode}
      isLiked={isLiked}
      isLyricsOpen={nowPlayingOpen && nowPlayingTab === 'lyrics'}
      isExpanded={nowPlayingOpen}
      onToggleLike={() => void handleToggleLike()}
      onPlayPause={() => void s.togglePlay()}
      onPrevious={() => void s.previous()}
      onNext={() => void s.next()}
      onSeek={(seconds) => void s.seek(seconds)}
      onVolumeChange={(volume) => s.setVolume(volume)}
      onToggleMute={() => s.toggleMute()}
      onToggleShuffle={() => s.toggleShuffle()}
      onToggleRepeat={() => s.toggleRepeat()}
      onToggleLyrics={() => {
        if (nowPlayingOpen && nowPlayingTab === 'lyrics') closeNowPlaying();
        else openNowPlaying('lyrics');
      }}
      onToggleExpand={() => (nowPlayingOpen ? closeNowPlaying() : openNowPlaying())}
      onExpandNowPlaying={() => (nowPlayingOpen ? closeNowPlaying() : openNowPlaying())}
      onMoreOptions={() => setPlaybackOptionsOpen(true)}
      onArtistClick={() => {
        const route = track.artistId ? routeForBrowseId(track.artistId) : null;
        if (route) navigate(route);
      }}
      onAddToPlaylist={() => setAddToPlaylistTrack(track)}
      onShare={() => void handleShare()}
    />
  );
}
