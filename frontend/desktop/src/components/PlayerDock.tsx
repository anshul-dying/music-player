import { PlayerBar } from '@mp/dying';
import { toTrackData } from '../lib/mappers';
import { routeForBrowseId, useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';

export interface PlayerDockProps {
  showQueue: boolean;
  onQueueToggle: () => void;
}

export function PlayerDock({ showQueue, onQueueToggle }: PlayerDockProps) {
  const s = usePlayerStore();
  const navigate = useNavStore((n) => n.navigate);

  const openAlbum = () => {
    const route = s.currentTrack?.albumId ? routeForBrowseId(s.currentTrack.albumId) : null;
    if (route) navigate(route);
  };

  return (
    <PlayerBar
      currentTrack={s.currentTrack ? toTrackData(s.currentTrack) : null}
      isPlaying={s.playbackState === 'playing' || s.playbackState === 'loading'}
      currentTime={s.currentTime}
      duration={s.duration || s.currentTrack?.duration || 0}
      volume={s.isMuted ? 0 : s.volume}
      isMuted={s.isMuted}
      isShuffle={s.isShuffle}
      repeatMode={s.repeatMode}
      showQueue={showQueue}
      onPlayPause={() => s.togglePlay()}
      onPrevious={() => s.previous()}
      onNext={() => s.next()}
      onSeek={(seconds) => s.seek(seconds)}
      onVolumeChange={(volume) => s.setVolume(volume)}
      onMuteToggle={() => s.toggleMute()}
      onShuffleToggle={() => s.toggleShuffle()}
      onRepeatToggle={() => s.toggleRepeat()}
      onQueueToggle={onQueueToggle}
      onExpandNowPlaying={openAlbum}
    />
  );
}
