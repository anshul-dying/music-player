import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FullPlayerView, type RelatedItem, useToast } from '@mp/dying';
import type { LyricsResponse } from '@mp/api-contract';
import { apiFetch } from '../../lib/apiClient';
import { engine } from '../../lib/engine';
import { toTrackData } from '../../lib/mappers';
import { useLibraryStore } from '../../stores/library';
import { useModalStore } from '../../stores/modals';
import { routeForBrowseId, useNavStore } from '../../stores/nav';
import { usePlayerStore } from '../../stores/player';

export function NowPlayingOverlay() {
  const { toast } = useToast();
  const prefersReduced = useReducedMotion();
  const open = useModalStore((m) => m.nowPlayingOpen);
  const activeTab = useModalStore((m) => m.nowPlayingTab);
  const { closeNowPlaying, setNowPlayingTab } = useModalStore.getState();

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playbackState = usePlayerStore((s) => s.playbackState);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isShuffle = usePlayerStore((s) => s.isShuffle);
  const infiniteRadio = usePlayerStore((s) => s.infiniteRadio);
  const queueFilter = usePlayerStore((s) => s.queueFilter);
  const {
    togglePlay,
    seek,
    playIndex,
    playWithRadio,
    removeFromQueue,
    moveQueueItem,
    toggleInfiniteRadio,
    setQueueFilter,
  } = usePlayerStore.getState();

  const likedTracks = useLibraryStore((s) => s.likedTracks);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist);
  const navigate = useNavStore((s) => s.navigate);

  const videoId = currentTrack?.videoId || currentTrack?.id || '';

  const lyricsQuery = useQuery({
    queryKey: ['lyrics', videoId, currentTrack?.title, currentTrack?.artist],
    queryFn: () => {
      const params = new URLSearchParams({
        videoId,
        title: currentTrack?.title || '',
        artist: currentTrack?.artist || '',
      });
      return apiFetch<LyricsResponse>(`/api/lyrics?${params.toString()}`);
    },
    enabled: open && Boolean(videoId),
    retry: 1,
  });

  const relatedQuery = useQuery({
    queryKey: ['related', videoId],
    queryFn: () => engine.getNextRadio(videoId),
    enabled: open && Boolean(videoId) && activeTab === 'related',
  });

  const likedIds = new Set(likedTracks.map((t) => t.videoId || t.id));
  const trackData = currentTrack ? { ...toTrackData(currentTrack), isLiked: likedIds.has(videoId) } : null;
  const queueData = queue.map((t) => ({ ...toTrackData(t), isLiked: likedIds.has(t.videoId || t.id) }));

  const lyricsPayload = lyricsQuery.data
    ? lyricsQuery.data.synced && lyricsQuery.data.lines.length > 0
      ? lyricsQuery.data.lines
      : lyricsQuery.data.plainLyrics || undefined
    : undefined;

  const relatedItems: RelatedItem[] = (relatedQuery.data?.related ?? []).slice(0, 12).map((item) => ({
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    type: item.type === 'artist' || item.type === 'album' || item.type === 'playlist' ? item.type : 'song',
    thumbnailUrl: item.thumbnail,
    browseId: item.browseId,
    videoId: item.videoId,
  }));

  const handleSaveQueue = async () => {
    if (queue.length === 0) return;
    const name = currentTrack ? `${currentTrack.title} Radio` : 'Saved Queue';
    try {
      const created = await createPlaylist(name);
      if (!created) return;
      for (const track of queue) {
        await addTrackToPlaylist(created.id, track);
      }
      toast({ title: 'Queue saved as playlist', description: name, variant: 'success' });
    } catch {
      toast({ title: 'Could not save queue', variant: 'error' });
    }
  };

  return (
    <AnimatePresence>
      {open && currentTrack && trackData && (
        <motion.div
          key="now-playing-overlay"
          initial={prefersReduced ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? undefined : { opacity: 0, y: 20 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-full pb-24 will-change-transform"
        >
          <FullPlayerView
            track={trackData}
            isPlaying={playbackState === 'playing'}
            currentTime={currentTime}
            duration={duration || currentTrack.duration || 0}
            onPlayPause={() => void togglePlay()}
            onSeek={(sec) => void seek(sec)}
            onClose={closeNowPlaying}
            activeTab={activeTab}
            onTabChange={setNowPlayingTab}
            queue={queueData}
            currentIndex={currentIndex}
            isShuffle={isShuffle}
            infiniteRadio={infiniteRadio}
            onToggleInfiniteRadio={toggleInfiniteRadio}
            activeQueueFilter={queueFilter}
            onQueueFilterChange={(filter) => void setQueueFilter(filter)}
            onSaveQueue={() => void handleSaveQueue()}
            onSelectTrack={(td) => {
              const idx = queue.findIndex((q) => (q.videoId || q.id) === td.id);
              if (idx >= 0) void playIndex(idx);
            }}
            onRemoveFromQueue={(id) => {
              const idx = queue.findIndex((q) => (q.videoId || q.id) === id);
              if (idx >= 0) removeFromQueue(idx);
            }}
            onMoveQueueItem={moveQueueItem}
            lyrics={lyricsPayload}
            isLyricsLoading={lyricsQuery.isPending}
            related={relatedItems}
            onSelectRelated={(item) => {
              if (item.browseId) {
                const r = routeForBrowseId(item.browseId);
                if (r) {
                  closeNowPlaying();
                  navigate(r);
                }
                return;
              }
              if (item.videoId) {
                void playWithRadio({
                  id: item.videoId,
                  videoId: item.videoId,
                  title: item.title,
                  artist: item.subtitle || 'YouTube Music',
                  thumbnail: item.thumbnailUrl || item.thumbnail || '',
                  duration: 0,
                });
              }
            }}
            onLikeToggle={() => {
              void toggleLike(currentTrack).then((liked) => {
                toast({
                  title: liked ? 'Added to Liked Music' : 'Removed from Liked Music',
                  description: currentTrack.title,
                  variant: 'success',
                });
              });
            }}
            onShare={async () => {
              const url = `https://music.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
              try {
                await navigator.clipboard.writeText(url);
                toast({ title: 'Link copied', description: currentTrack.title, variant: 'success' });
              } catch {
                toast({ title: 'Could not copy link', variant: 'error' });
              }
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
