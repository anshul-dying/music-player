import { useQuery } from '@tanstack/react-query';
import { EmptyState, Heading, PageHeader, Stack } from '@mp/dying';
import { engine } from '../lib/engine';
import { QueryState } from '../components/QueryState';
import { ShelfRow } from '../components/ShelfRow';
import { TrackList } from '../components/TrackList';

export function SearchView({ query }: { query: string }) {
  const results = useQuery({
    queryKey: ['search', query],
    queryFn: () => engine.searchCategorized(query),
    enabled: query.trim().length > 0,
  });

  return (
    <Stack gap="10">
      <PageHeader title={`“${query}”`} kicker="Search" />
      <QueryState {...results}>
        {({ songs, artists, albums, playlists }) =>
          songs.length + artists.length + albums.length + playlists.length === 0 ? (
            <EmptyState title="No results" description="Try a different spelling or a shorter search." />
          ) : (
            <Stack gap="10">
              {songs.length > 0 && (
                <Stack gap="4">
                  <Heading level={2} size="h3">
                    Songs
                  </Heading>
                  <TrackList tracks={songs} radioOnPlay />
                </Stack>
              )}
              <ShelfRow title="Artists" items={artists} />
              <ShelfRow title="Albums" items={albums} />
              <ShelfRow title="Playlists" items={playlists} />
            </Stack>
          )
        }
      </QueryState>
    </Stack>
  );
}
