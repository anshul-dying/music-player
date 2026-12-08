'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ListMusic, Plus, Share2, Trash2, Youtube } from 'lucide-react';
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  IconButton,
  Card,
  Badge,
  EmptyState,
  useToast,
} from '@mp/dying';
import { type Playlist } from '@/stores/libraryStore';
import { DeletePlaylistDialog } from '@/components/DeletePlaylistDialog';
import {
  buildPlaylistShareUrl,
  shareOrCopyLink,
  shareYouTubePlaylist,
} from '@/lib/shareLink';
import { partitionLibraryPlaylists } from './libraryPlaylists';

export type PlaylistTab = 'all' | 'local' | 'youtube';

export interface LibraryPlaylistsSectionProps {
  playlists: Playlist[];
  syncedPlaylists: any[];
  isYouTubeAuthenticated: boolean;
  onCreatePlaylist: () => void;
}

export const LibraryPlaylistsSection: React.FC<LibraryPlaylistsSectionProps> = ({
  playlists,
  syncedPlaylists,
  isYouTubeAuthenticated,
  onCreatePlaylist,
}) => {
  const router = useRouter();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<PlaylistTab>('all');
  const [playlistToDelete, setPlaylistToDelete] = useState<{ id: string; name: string } | null>(null);

  const { localPlaylists, youtubePlaylists } = partitionLibraryPlaylists(
    playlists,
    syncedPlaylists
  );

  const displayedLocalPlaylists =
    activeTab === 'youtube' ? [] : localPlaylists;
  const displayedYouTubePlaylists =
    activeTab === 'local' ? [] : youtubePlaylists;

  const totalCount = localPlaylists.length + youtubePlaylists.length;

  return (
    <Box className="mb-12">
      <Flex align="center" justify="between" className="mb-2">
        <Heading level={2} className="text-xl sm:text-2xl font-bold text-text-primary">
          Playlists
        </Heading>

        {isYouTubeAuthenticated && (
          <Flex align="center" gap="1" className="p-1 rounded-xl bg-surface-active/40 border border-border-subtle">
            <Button
              variant={activeTab === 'all' ? 'secondary' : 'ghost'}
              size="xs"
              className="rounded-lg"
              onClick={() => setActiveTab('all')}
            >
              All ({totalCount})
            </Button>
            <Button
              variant={activeTab === 'local' ? 'secondary' : 'ghost'}
              size="xs"
              className="rounded-lg"
              onClick={() => setActiveTab('local')}
            >
              Local ({localPlaylists.length})
            </Button>
            <Button
              variant={activeTab === 'youtube' ? 'secondary' : 'ghost'}
              size="xs"
              className="rounded-lg"
              onClick={() => setActiveTab('youtube')}
            >
              YouTube ({youtubePlaylists.length})
            </Button>
          </Flex>
        )}
      </Flex>

      {youtubePlaylists.length > 0 && activeTab !== 'local' && (
        <Text size="xs" className="text-text-tertiary mb-4">
          Note: YouTube playlists are synced read-only — you can&apos;t delete your YouTube playlists from here.
        </Text>
      )}

      {displayedLocalPlaylists.length === 0 && displayedYouTubePlaylists.length === 0 ? (
        <EmptyState
          icon={<ListMusic size={32} />}
          title="No Playlists Found"
          description="Create custom playlists or sync your YouTube Music library."
          actionSlot={
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus size={16} />}
              onClick={onCreatePlaylist}
            >
              Create Playlist
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {displayedLocalPlaylists.map((playlist) => {
            const cover = playlist.coverArt;
            return (
              <Card
                key={playlist.id}
                className="group p-4 rounded-2xl border border-border-subtle bg-surface hover:bg-surface-hover/80 transition-all cursor-pointer shadow-md"
                onClick={() => router.push(`/playlist/${playlist.id}`)}
              >
                <Box className="aspect-square w-full rounded-xl bg-surface-active/60 border border-border-subtle flex items-center justify-center mb-3 relative overflow-hidden">
                  {cover ? (
                    <img
                      src={cover}
                      alt={playlist.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <ListMusic size={32} className="text-text-tertiary" />
                  )}
                  {playlist.source === 'youtube' && (
                    <Badge variant="accent" size="xs" className="absolute top-2 right-2">
                      YT
                    </Badge>
                  )}
                </Box>
                <Flex align="start" justify="between" gap="2">
                  <Box className="min-w-0 flex-1">
                    <Heading level={4} className="text-sm font-semibold text-text-primary truncate">
                      {playlist.name}
                    </Heading>
                    <Text size="xs" className="text-text-secondary mt-0.5">
                      {playlist.source === 'youtube' ? 'YouTube' : 'Local'} {playlist.trackCount ? `• ${playlist.trackCount} songs` : ''}
                    </Text>
                  </Box>
                  <Flex align="center" gap="1" className="shrink-0">
                    <IconButton
                      aria-label={`Share ${playlist.name}`}
                      variant="ghost"
                      size="sm"
                      className="text-text-tertiary hover:text-text-primary opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                      icon={<Share2 size={14} />}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (playlist.source === 'youtube') {
                          shareYouTubePlaylist({
                            ytPlaylistId: playlist.ytPlaylistId,
                            title: playlist.name,
                            toast,
                          });
                          return;
                        }
                        const origin = typeof window !== 'undefined' ? window.location.origin : '';
                        void shareOrCopyLink({
                          url: buildPlaylistShareUrl(origin, playlist.id),
                          title: playlist.name,
                          toast,
                        });
                      }}
                    />
                    {playlist.source !== 'youtube' && (
                      <IconButton
                        aria-label={`Delete ${playlist.name}`}
                        variant="ghost"
                        size="sm"
                        className="text-text-tertiary hover:text-status-error opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                        icon={<Trash2 size={14} />}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPlaylistToDelete({ id: playlist.id, name: playlist.name });
                        }}
                      />
                    )}
                  </Flex>
                </Flex>
              </Card>
            );
          })}

          {displayedYouTubePlaylists.map((playlist) => {
            const cover = playlist.coverArt;
            return (
              <Card
                key={playlist.id || playlist.browseId}
                className="group p-4 rounded-2xl border border-border-subtle bg-surface hover:bg-surface-hover/80 transition-all cursor-pointer shadow-md"
                onClick={() => {
                  if (playlist.id) {
                    router.push(`/playlist/${playlist.id}`);
                  }
                }}
              >
                <Box className="aspect-square w-full rounded-xl bg-surface-active/60 border border-border-subtle flex items-center justify-center mb-3 relative overflow-hidden">
                  {cover ? (
                    <img
                      src={cover}
                      alt={playlist.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <Youtube size={32} className="text-red-400" />
                  )}
                  <Badge variant="accent" size="xs" className="absolute top-2 right-2">YT</Badge>
                </Box>
                <Flex align="start" justify="between" gap="2">
                  <Box className="min-w-0 flex-1">
                    <Heading level={4} className="text-sm font-semibold text-text-primary truncate">
                      {playlist.name}
                    </Heading>
                    <Text size="xs" className="text-text-secondary mt-0.5 truncate">
                      YouTube {playlist.trackCount ? `• ${playlist.trackCount} songs` : ''}
                    </Text>
                  </Box>
                  {playlist.id && (
                    <IconButton
                      aria-label={`Share ${playlist.name}`}
                      variant="ghost"
                      size="sm"
                      className="text-text-tertiary hover:text-text-primary shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                      icon={<Share2 size={14} />}
                      onClick={(e) => {
                        e.stopPropagation();
                        shareYouTubePlaylist({
                          ytPlaylistId: playlist.ytPlaylistId || playlist.browseId,
                          title: playlist.name,
                          toast,
                        });
                      }}
                    />
                  )}
                </Flex>
              </Card>
            );
          })}
        </div>
      )}

      <DeletePlaylistDialog
        playlist={playlistToDelete}
        open={Boolean(playlistToDelete)}
        onOpenChange={(open) => {
          if (!open) setPlaylistToDelete(null);
        }}
      />
    </Box>
  );
};
