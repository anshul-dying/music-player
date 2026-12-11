import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, EmptyState, Flex, Heading, PageHeader, Skeleton, Stack, Text } from '@mp/dying';
import { Search } from 'lucide-react';
import { engine } from '../lib/engine';
import { useNavStore } from '../stores/nav';
import { QueryState } from '../components/QueryState';
import { ShelfRow } from '../components/ShelfRow';
import { TrackList } from '../components/TrackList';

type SearchFilter = 'all' | 'songs' | 'artists' | 'albums' | 'playlists';

function SearchSkeleton() {
  return (
    <Stack gap="8">
      <Stack gap="4">
        <Skeleton className="h-6 w-28" />
        <Flex gap="4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-44 rounded-2xl shrink-0" />
          ))}
        </Flex>
      </Stack>
      <Stack gap="2">
        <Skeleton className="h-6 w-24" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </Stack>
    </Stack>
  );
}

export function SearchView({ query }: { query: string }) {
  const [filter, setFilter] = useState<SearchFilter>('all');
  const navigate = useNavStore((s) => s.navigate);
  const trimmed = query.trim();

  const results = useQuery({
    queryKey: ['search', trimmed],
    queryFn: () => engine.searchCategorized(trimmed),
    enabled: trimmed.length > 0,
  });

  if (!trimmed) {
    return (
      <Stack gap="6">
        <PageHeader title="Search Music" kicker="Discover" />
        <EmptyState
          icon={<Search className="h-10 w-10" />}
          title="Search songs, albums, artists, and playlists"
          description="Type in the search bar above or press / or ⌘K to jump right in."
        />
      </Stack>
    );
  }

  const show = (cat: Exclude<SearchFilter, 'all'>) => filter === 'all' || filter === cat;
  const counts = results.data
    ? {
        all:
          results.data.songs.length +
          results.data.artists.length +
          results.data.albums.length +
          results.data.playlists.length,
        songs: results.data.songs.length,
        artists: results.data.artists.length,
        albums: results.data.albums.length,
        playlists: results.data.playlists.length,
      }
    : null;

  const categories: { id: SearchFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'songs', label: 'Songs' },
    { id: 'artists', label: 'Artists' },
    { id: 'albums', label: 'Albums' },
    { id: 'playlists', label: 'Playlists' },
  ];

  return (
    <Stack gap="6">
      <Flex justify="between" align="end" wrap="wrap" gap="3">
        <PageHeader title={`“${trimmed}”`} kicker="Search" />
        {results.isFetching && (
          <Badge variant="glass" size="sm">
            Searching InnerTube...
          </Badge>
        )}
      </Flex>

      <Flex gap="2" wrap="wrap">
        {categories.map((cat) => {
          const count = counts ? counts[cat.id] : null;
          const active = filter === cat.id;
          return (
            <Button
              key={cat.id}
              variant={active ? 'primary' : 'secondary'}
              size="sm"
              className="rounded-full"
              onClick={() => setFilter(cat.id)}
            >
              {cat.label}
              {count !== null && (
                <Text as="span" size="xs" className="ml-1.5 opacity-75">
                  ({count})
                </Text>
              )}
            </Button>
          );
        })}
      </Flex>

      <QueryState
        {...results}
        loadingFallback={<SearchSkeleton />}
        onRetry={() => void results.refetch()}
        onGoHome={() => navigate({ name: 'home' })}
      >
        {({ songs, artists, albums, playlists }) => {
          const total =
            (show('songs') ? songs.length : 0) +
            (show('artists') ? artists.length : 0) +
            (show('albums') ? albums.length : 0) +
            (show('playlists') ? playlists.length : 0);

          if (total === 0) {
            return <EmptyState title="No results" description="Try a different spelling or switch filter category." />;
          }

          return (
            <Stack gap="10">
              {show('artists') && <ShelfRow title="Artists" items={artists} />}
              {show('albums') && <ShelfRow title="Albums" items={albums} />}
              {show('playlists') && <ShelfRow title="Playlists" items={playlists} />}
              {show('songs') && songs.length > 0 && (
                <Stack gap="4">
                  <Heading level={2} size="h3">
                    Songs
                  </Heading>
                  <TrackList tracks={songs} radioOnPlay />
                </Stack>
              )}
            </Stack>
          );
        }}
      </QueryState>
    </Stack>
  );
}
