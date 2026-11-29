'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { usePlayerStore } from '../stores/playerStore';
import { useYouTubeAuthStore } from '../stores/youtubeAuthStore';
import { prefetchRouteQuery } from '../lib/queryKeys';

export function useRoutePrefetch() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const getHomeFeed = usePlayerStore((s) => s.getHomeFeed);
  const getExploreFeed = usePlayerStore((s) => s.getExploreFeed);
  const getAlbum = usePlayerStore((s) => s.getAlbum);
  const getArtist = usePlayerStore((s) => s.getArtist);
  const networkAdapterType = usePlayerStore((s) => s.networkAdapterType);
  const isYouTubeAuthenticated = useYouTubeAuthStore((s) => s.isYouTubeAuthenticated);

  return useCallback(
    (path: string) => {
      router.prefetch(path);
      prefetchRouteQuery(queryClient, path, {
        getHomeFeed,
        getExploreFeed,
        getAlbum,
        getArtist,
        auth: isYouTubeAuthenticated,
        adapter: networkAdapterType,
      });
    },
    [
      router,
      queryClient,
      getHomeFeed,
      getExploreFeed,
      getAlbum,
      getArtist,
      isYouTubeAuthenticated,
      networkAdapterType,
    ]
  );
}
