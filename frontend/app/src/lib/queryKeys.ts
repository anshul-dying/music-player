import type { QueryClient } from '@tanstack/react-query';
import type { NetworkAdapterType } from '../stores/playerStore';

export const queryKeys = {
  homeFeed: (mood: string | null, auth: boolean, adapter: NetworkAdapterType) =>
    ['homeFeed', mood ?? 'default', auth, adapter] as const,
  exploreFeed: (chipParams: string | null, auth: boolean, adapter: NetworkAdapterType) =>
    ['exploreFeed', chipParams ?? 'all', auth, adapter] as const,
  search: (q: string) => ['searchCategorized', q] as const,
  playlist: (id: string) => ['playlist', id] as const,
  album: (id: string) => ['album', id] as const,
  artist: (id: string) => ['artist', id] as const,
};

export function prefetchRouteQuery(
  queryClient: QueryClient,
  path: string,
  fetchers: {
    getHomeFeed: (mood?: string) => Promise<any>;
    getExploreFeed: () => Promise<any>;
    getAlbum: (id: string) => Promise<any>;
    getArtist: (id: string) => Promise<any>;
    auth: boolean;
    adapter: NetworkAdapterType;
  }
) {
  if (path === '/') {
    void queryClient.prefetchQuery({
      queryKey: queryKeys.homeFeed(null, fetchers.auth, fetchers.adapter),
      queryFn: () => fetchers.getHomeFeed(undefined),
    });
  } else if (path === '/explore') {
    void queryClient.prefetchQuery({
      queryKey: queryKeys.exploreFeed(null, fetchers.auth, fetchers.adapter),
      queryFn: () => fetchers.getExploreFeed(),
    });
  } else if (path.startsWith('/album/')) {
    const id = decodeURIComponent(path.slice('/album/'.length));
    if (id) {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.album(id),
        queryFn: () => fetchers.getAlbum(id),
      });
    }
  } else if (path.startsWith('/artist/')) {
    const id = decodeURIComponent(path.slice('/artist/'.length));
    if (id) {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.artist(id),
        queryFn: () => fetchers.getArtist(id),
      });
    }
  }
}
