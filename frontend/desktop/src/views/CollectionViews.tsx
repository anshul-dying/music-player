import { useQuery } from '@tanstack/react-query';
import { Button, Heading, Stack } from '@mp/dying';
import type { Track } from '@mp/player-core/native';
import { engine } from '../lib/engine';
import { useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { QueryState } from '../components/QueryState';
import { ShelfRow } from '../components/ShelfRow';
import { TrackList } from '../components/TrackList';
import { CollectionHeader } from './CollectionHeader';

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function playActions(tracks: Track[]) {
  const { playTracks } = usePlayerStore.getState();
  if (tracks.length === 0) return {};
  return {
    onPlay: () => playTracks(tracks, 0),
    onShuffle: () => playTracks(shuffled(tracks), 0),
  };
}

export function AlbumView({ id }: { id: string }) {
  const navigate = useNavStore((s) => s.navigate);
  const album = useQuery({ queryKey: ['album', id], queryFn: () => engine.getAlbum(id) });

  return (
    <QueryState {...album}>
      {(a) => (
        <Stack gap="6">
          <CollectionHeader
            kicker="Album"
            title={a.title}
            coverUrl={a.coverUrl}
            meta={
              <>
                {a.artistBrowseId ? (
                  <Button
                    variant="ghost"
                    size="xs"
                    className="px-1 font-medium text-text-primary"
                    onClick={() => navigate({ name: 'artist', id: a.artistBrowseId! })}
                  >
                    {a.artist}
                  </Button>
                ) : (
                  a.artist
                )}
                {[a.year, a.trackCount ? `${a.trackCount} songs` : null, a.duration]
                  .filter(Boolean)
                  .map((part) => ` · ${part}`)}
              </>
            }
            {...playActions(a.tracks)}
          />
          <TrackList tracks={a.tracks} showAlbum={false} showThumbnails={false} />
        </Stack>
      )}
    </QueryState>
  );
}

export function PlaylistView({ id }: { id: string }) {
  const playlist = useQuery({ queryKey: ['playlist', id], queryFn: () => engine.getPlaylist(id) });

  return (
    <QueryState {...playlist}>
      {(p) => (
        <Stack gap="6">
          <CollectionHeader
            kicker="Playlist"
            title={p.title}
            coverUrl={p.coverUrl}
            meta={[p.author, p.trackCount ? `${p.trackCount} songs` : null].filter(Boolean).join(' · ')}
            description={p.description}
            {...playActions(p.tracks)}
          />
          <TrackList tracks={p.tracks} />
        </Stack>
      )}
    </QueryState>
  );
}

export function ArtistView({ id }: { id: string }) {
  const artist = useQuery({ queryKey: ['artist', id], queryFn: () => engine.getArtist(id) });

  return (
    <QueryState {...artist}>
      {(a) => (
        <Stack gap="10">
          <CollectionHeader
            kicker="Artist"
            title={a.name}
            coverUrl={a.avatarUrl}
            roundCover
            meta={a.subscribers}
            description={a.description}
            {...playActions(a.topSongs)}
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
