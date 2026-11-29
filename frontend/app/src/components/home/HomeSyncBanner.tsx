'use client';

import React, { useEffect, useState } from 'react';
import {
  GlassCard,
  CardContent,
  Flex,
  Stack,
  Text,
  Button,
  IconButton,
  Badge,
  Tooltip,
} from '@mp/dying';
import { Youtube, Disc3, X, Sparkles } from 'lucide-react';
import { useYouTubeAuthStore } from '@/stores/youtubeAuthStore';
import { useSpotifyImportStore } from '@/stores/spotifyImportStore';
import { ConnectYouTubeModal } from '@/components/ConnectYouTubeModal';

const DISMISS_STORAGE_KEY = 'mp_home_sync_banner_dismissed';

/**
 * Dismissible onboarding banner on the Home page that surfaces YouTube Music
 * syncing and Spotify playlist import to new or unauthenticated users.
 */
export const HomeSyncBanner: React.FC = () => {
  const isYouTubeAuthenticated = useYouTubeAuthStore((s) => s.isYouTubeAuthenticated);
  const setSpotifyModalOpen = useSpotifyImportStore((s) => s.setModalOpen);

  const [hasMounted, setHasMounted] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [ytModalOpen, setYtModalOpen] = useState(false);

  useEffect(() => {
    setHasMounted(true);
    try {
      if (localStorage.getItem(DISMISS_STORAGE_KEY) === 'true') {
        setIsDismissed(true);
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage access errors
    }
  };

  if (!hasMounted || isDismissed || isYouTubeAuthenticated) {
    return null;
  }

  return (
    <>
      <GlassCard className="border-border-subtle">
        <CardContent className="p-4 sm:p-5">
          <Flex
            justify="between"
            align="center"
            className="flex-wrap gap-4"
          >
            <Flex align="center" gap="3" className="min-w-0 flex-1">
              <Flex
                align="center"
                justify="center"
                className="h-10 w-10 shrink-0 rounded-xl bg-surface-active text-brand-primary"
              >
                <Sparkles size={18} />
              </Flex>
              <Stack gap="1" className="min-w-0">
                <Flex align="center" gap="2" className="flex-wrap">
                  <Text size="sm" weight="semibold" className="text-text-primary">
                    Bring your music library
                  </Text>
                  <Badge variant="glass" size="sm">
                    Quick Setup
                  </Badge>
                </Flex>
                <Text size="xs" color="secondary">
                  Sync your YouTube Music playlists &amp; likes, or import your Spotify playlists in seconds.
                </Text>
              </Stack>
            </Flex>

            <Flex align="center" gap="2" className="shrink-0 flex-wrap">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Youtube size={15} className="text-status-error" />}
                onClick={() => setYtModalOpen(true)}
              >
                Sync YouTube
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Disc3 size={15} />}
                onClick={() => setSpotifyModalOpen(true)}
              >
                Import Spotify
              </Button>
              <Tooltip content="Dismiss">
                <IconButton
                  aria-label="Dismiss sync banner"
                  variant="ghost"
                  size="sm"
                  shape="circle"
                  icon={<X size={16} />}
                  onClick={handleDismiss}
                />
              </Tooltip>
            </Flex>
          </Flex>
        </CardContent>
      </GlassCard>

      <ConnectYouTubeModal open={ytModalOpen} onOpenChange={setYtModalOpen} />
    </>
  );
};
