import { MediaCard, MediaShelf } from '@mp/dying';
import type { ShelfItemData } from '@mp/player-core/native';
import { shelfItemToTrack } from '../lib/mappers';
import { routeForBrowseId, useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';

export interface ShelfRowProps {
  title: string;
  items: ShelfItemData[];
}

/** A horizontal shelf of cards. Songs play with radio; albums, artists and playlists open. */
export function ShelfRow({ title, items }: ShelfRowProps) {
  const navigate = useNavStore((s) => s.navigate);
  const playWithRadio = usePlayerStore((s) => s.playWithRadio);
  if (items.length === 0) return null;

  const open = (item: ShelfItemData) => {
    const route = item.browseId ? routeForBrowseId(item.browseId) : null;
    if (route) {
      navigate(route);
      return;
    }
    const track = shelfItemToTrack(item);
    if (track) playWithRadio(track);
  };

  const playNow = (item: ShelfItemData) => {
    const track = shelfItemToTrack(item);
    if (track) playWithRadio(track);
    else open(item);
  };

  return (
    <MediaShelf title={title}>
      {items.map((item) => (
        <MediaCard
          key={`${item.type}-${item.id}`}
          title={item.title}
          subtitle={item.subtitle}
          imageUrl={item.thumbnail}
          aspect="square"
          onClick={() => open(item)}
          onPlay={() => playNow(item)}
        />
      ))}
    </MediaShelf>
  );
}
