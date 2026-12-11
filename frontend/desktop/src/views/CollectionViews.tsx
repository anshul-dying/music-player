import { useQuery } from '@tanstack/react-query';
import { Button, Heading, Stack, useToast } from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { engine } from '../lib/engine';
import { useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { QueryState } from '../components/QueryState';
import { ShelfRow } from '../components/ShelfRow';
import { TrackList } from '../components/TrackList';
import { ArtistHeader } from '../components/ArtistHeader';
import { CollectionHeader } from './CollectionHeader';

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function useCollectionActions(tracks: Track[]) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playbackState = usePlayerStore((s) => s.playbackState);
  const { playTracks, togglePlay } = usePlayerStore.getState();

  const isCollectionActive = Boolean(
    currentTrack && tracks.some((t) => t.videoId === currentTrack.videoId)
  );
  const isPlaying = isCollectionActive && playbackState === 'playing';

  if (tracks.length === 0) return { isPlaying: false };

  return {
    isPlaying,
    onPlay: () => {
      if (isCollectionActive) {
        togglePlay();
        return;
      }
      playTracks(tracks, 0);
    },
    onShuffle: () => playTracks(shuffled(tracks), 0),
  };
}

function useCopyShareLink() {
  const { toast } = useToast();
  return async (title: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Link copied', description: title, variant: 'success' });
    } catch {
      toast({ title: 'Could not copy link', variant: 'error' });
    }
  };
}

function AlbumContent({ id }: { id: string }) {
  const navigate = useNavStore((s) => s.navigate);
  const copyShare = useCopyShareLink();
  const album = useQuery({ queryKey: ['album', id], queryFn: () => engine.getAlbum(id) });
  const actions = useCollectionActions(album.data?.tracks ?? []);

  return (
    <QueryState {...album}>
      {(a) => (
        <Stack gap="6">
          <CollectionHeader
            kicker="Album"
            title={a.title}
            coverUrl={a.coverUrl}
            playLabel="Play album"
            meta={
              <>
                {a.artistBrowseId ? (
                  <Button
                    variant="ghost"
                    size="xs"
                    className="h-auto p-0 font-medium text-text-primary hover:underline"
                    onClick={() => navigate({ name: 'artist', id: a.artistBrowseId! })}
                  >
                    {a.artist}
                  </Button>
                ) : (
                  <span className="font-medium text-text-primary">{a.artist}</span>
                )}
                {[a.year, a.trackCount ? `${a.trackCount} songs` : null, a.duration]
                  .filter(Boolean)
                  .map((part) => ` · ${part}`)}
              </>
            }
            onShare={() => void copyShare(a.title, `https://music.youtube.com/browse/${encodeURIComponent(id)}`)}
            {...actions}
          />
          <TrackList tracks={a.tracks} showAlbum={false} showThumbnails={true} />
        </Stack>
      )}
    </QueryState>
  );
}

export function AlbumView({ id }: { id: string }) {
  return <AlbumContent id={id} />;
}

export function PlaylistView({ id }: { id: string }) {
  const copyShare = useCopyShareLink();
  const playlist = useQuery({ queryKey: ['playlist', id], queryFn: () => engine.getPlaylist(id) });
  const actions = useCollectionActions(playlist.data?.tracks ?? []);

  return (
    <QueryState {...playlist}>
      {(p) => (
        <Stack gap="6">
          <CollectionHeader
            kicker="Playlist"
            title={p.title}
            coverUrl={p.coverUrl}
            playLabel="Play playlist"
            meta={[p.author, p.trackCount ? `${p.trackCount} songs` : null].filter(Boolean).join(' · ')}
            description={p.description}
            onShare={() => void copyShare(p.title, `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}`)}
            {...actions}
          />
          <TrackList tracks={p.tracks} />
        </Stack>
      )}
    </QueryState>
  );
}

export function ArtistView({ id }: { id: string }) {
  const copyShare = useCopyShareLink();
  const artist = useQuery({ queryKey: ['artist', id], queryFn: () => engine.getArtist(id) });
  const actions = useCollectionActions(artist.data?.topSongs ?? []);
  const { playWithRadio } = usePlayerStore.getState();

  return (
    <QueryState {...artist}>
      {(a) => (
        <Stack gap="10">
          <ArtistHeader
            artist={a}
            isThisArtistPlaying={actions.isPlaying}
            onPlayAll={(shuffle) => (shuffle ? actions.onShuffle?.() : actions.onPlay?.())}
            onRadio={a.topSongs.length > 0 ? () => void playWithRadio(a.topSongs[0]) : undefined}
            onShare={() => void copyShare(a.name, `https://music.youtube.com/channel/${encodeURIComponent(id)}`)}
          />
          {a.topSongs.length > 0 && (
            <Stack gap="4">
              <Heading level={2} size="h3">
                Top songs
              </Heading>
              <TrackList tracks={a.topSongs} />
            </Stack>
          )}
          <ShelfRow title="Albums" items={a.albums} />
          <ShelfRow title="Singles" items={a.singles} />
          <ShelfRow title="Fans also like" items={a.relatedArtists} />
        </Stack>
      )}
    </QueryState>
  );
}
