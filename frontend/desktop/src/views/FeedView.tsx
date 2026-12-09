import { useQuery } from '@tanstack/react-query';
import { Heading, PageHeader, Stack } from '@mp/dying';
import { engine } from '../lib/engine';
import { QueryState } from '../components/QueryState';
import { ShelfRow } from '../components/ShelfRow';
import { TrackList } from '../components/TrackList';

const FEEDS = {
  home: { title: 'Home', kicker: 'Listen now', load: () => engine.getHomeFeed() },
  explore: { title: 'Explore', kicker: 'New releases and charts', load: () => engine.getExploreFeed() },
};

/** Home and Explore share one layout: quick picks, then shelves. */
export function FeedView({ feed }: { feed: keyof typeof FEEDS }) {
  const { title, kicker, load } = FEEDS[feed];
  const query = useQuery({ queryKey: ['feed', feed], queryFn: load });

  return (
    <Stack gap="10">
      <PageHeader title={title} kicker={kicker} />
      <QueryState {...query}>
        {(data) => (
          <Stack gap="10">
            {data.quickPicks.length > 0 && (
              <Stack gap="4">
                <Heading level={2} size="h3">
                  Quick picks
                </Heading>
                <TrackList tracks={data.quickPicks.slice(0, 8)} radioOnPlay showAlbum={false} />
              </Stack>
            )}
            {data.shelves.map((shelf) => (
              <ShelfRow key={shelf.id} title={shelf.title} items={shelf.items} />
            ))}
          </Stack>
        )}
      </QueryState>
    </Stack>
  );
}
