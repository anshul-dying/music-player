import { Box, EmptyState, Flex, GlassPanel, Heading, IconButton, TrackTable } from '@mp/dying';
import { ListMusic, X } from 'lucide-react';
import { toTrackData } from '../lib/mappers';
import { usePlayerStore } from '../stores/player';

/** Up-next list on the right edge. Click a song to jump to it. */
export function QueuePanel({ onClose }: { onClose: () => void }) {
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.playbackState === 'playing');
  const { playIndex, togglePlay, removeFromQueue } = usePlayerStore.getState();

  const indexOf = (id: string) => queue.findIndex((t) => (t.videoId || t.id) === id);

  return (
    <GlassPanel className="fixed bottom-24 right-4 top-4 z-30 flex w-96 flex-col overflow-hidden">
      <Flex align="center" justify="between" className="px-4 py-3">
        <Heading level={2} size="h5">
          Up next
        </Heading>
        <IconButton aria-label="Close queue" variant="ghost" size="sm" icon={<X className="h-4 w-4" />} onClick={onClose} />
      </Flex>
      <Box className="flex-1 overflow-y-auto px-2 pb-4">
        {queue.length === 0 ? (
          <EmptyState icon={<ListMusic className="h-6 w-6" />} title="Queue is empty" description="Play a song to start one." />
        ) : (
          <TrackTable
            tracks={queue.map(toTrackData)}
            currentTrackId={queue[currentIndex]?.videoId ?? null}
            isPlaying={isPlaying}
            compact
            showAlbum={false}
            onTrackSelect={(track) => playIndex(indexOf(track.id))}
            onTrackPlay={(track) => playIndex(indexOf(track.id))}
            onTrackPause={() => togglePlay()}
            renderActions={(track) => (
              <IconButton
                aria-label={`Remove ${track.title} from queue`}
                variant="ghost"
                size="xs"
                icon={<X className="h-3.5 w-3.5" />}
                onClick={(e) => {
                  e.stopPropagation();
                  removeFromQueue(indexOf(track.id));
                }}
              />
            )}
          />
        )}
      </Box>
    </GlassPanel>
  );
}
