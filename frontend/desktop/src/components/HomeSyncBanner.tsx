import { useState } from 'react';
import {
  Badge,
  Button,
  CardContent,
  Flex,
  GlassCard,
  IconButton,
  Stack,
  Text,
  Tooltip,
} from '@mp/dying';
import { Disc3, Sparkles, X } from 'lucide-react';
import { useModalStore } from '../stores/modals';

const DISMISS_STORAGE_KEY = 'mp_home_sync_banner_dismissed';

function readDismissedState(): boolean {
  try {
    return localStorage.getItem(DISMISS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Dismissible onboarding banner on Home that surfaces Spotify playlist import. */
export function HomeSyncBanner() {
  const setSpotifyImportOpen = useModalStore((s) => s.setSpotifyImportOpen);
  const [isDismissed, setIsDismissed] = useState(readDismissedState);

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage access errors in restricted environments
    }
  };

  if (isDismissed) {
    return null;
  }

  return (
    <GlassCard className="border-border-subtle">
      <CardContent className="p-4 sm:p-5">
        <Flex justify="between" align="center" className="flex-wrap gap-4">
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
                Import your Spotify playlists and liked songs into your library in seconds.
              </Text>
            </Stack>
          </Flex>

          <Flex align="center" gap="2" className="shrink-0 flex-wrap">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Disc3 size={15} />}
              onClick={() => setSpotifyImportOpen(true)}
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
  );
}
