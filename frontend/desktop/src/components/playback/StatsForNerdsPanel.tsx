import { useState } from 'react';
import { Box, Flex, IconButton, Separator, Stack, Text } from '@mp/dying';
import { Check, Copy } from 'lucide-react';

export interface DesktopDiagnosticInfo {
  codec: string;
  activeItag: number;
  bitrate: number;
  sampleRate: number;
  activeClient: string;
  pipeline: string;
}

export interface StatsForNerdsPanelProps {
  videoId: string;
  trackTitle: string;
  trackArtist: string;
  stats: DesktopDiagnosticInfo | null;
}

export function StatsForNerdsPanel({
  videoId,
  trackTitle,
  trackArtist,
  stats,
}: StatsForNerdsPanelProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyToClipboard = async (text: string, fieldName: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // fallback
    }
  };

  const activeCodec = stats?.codec || 'Opus (itag 251)';
  const formattedBitrate = stats?.bitrate ? `${Math.round(stats.bitrate / 1000)} kbps` : '160 kbps';
  const formattedSampleRate = stats?.sampleRate ? `${(stats.sampleRate / 1000).toFixed(1)} kHz` : '48.0 kHz';
  const activeClientName = stats?.activeClient || 'VISIONOS';
  const networkMode = stats?.pipeline || 'Direct Native (libmpv)';

  return (
    <Box className="p-3.5 rounded-xl bg-surface-active border border-border-subtle animate-in fade-in-50 duration-150">
      <Stack gap="2" className="text-xs font-mono">
        <Box>
          <Text size="xs" weight="semibold" className="text-text-primary font-sans truncate">
            {trackTitle}
          </Text>
          <Text size="xs" className="text-text-tertiary font-sans truncate">
            {trackArtist}
          </Text>
        </Box>

        <Separator />

        <Flex justify="between" align="center">
          <Text size="xs" className="text-text-tertiary">
            Video ID
          </Text>
          <Flex align="center" gap="1">
            <Text size="xs" className="text-text-primary font-mono select-all">
              {videoId}
            </Text>
            <IconButton
              aria-label="Copy Video ID"
              variant="ghost"
              size="xs"
              icon={
                copiedField === 'videoId' ? (
                  <Check size={12} className="text-accent" />
                ) : (
                  <Copy size={12} />
                )
              }
              onClick={() => void copyToClipboard(videoId, 'videoId')}
            />
          </Flex>
        </Flex>

        <Flex justify="between" align="center">
          <Text size="xs" className="text-text-tertiary">
            Codec
          </Text>
          <Text size="xs" weight="medium" className="text-text-primary">
            {activeCodec}
          </Text>
        </Flex>

        <Flex justify="between" align="center">
          <Text size="xs" className="text-text-tertiary">
            Format
          </Text>
          <Text size="xs" weight="medium" className="text-text-primary">
            {formattedBitrate} • {formattedSampleRate}
          </Text>
        </Flex>

        <Flex justify="between" align="center">
          <Text size="xs" className="text-text-tertiary">
            Client
          </Text>
          <Text size="xs" weight="medium" className="text-accent">
            {activeClientName}
          </Text>
        </Flex>

        <Flex justify="between" align="center">
          <Text size="xs" className="text-text-tertiary">
            Pipeline
          </Text>
          <Text size="xs" weight="medium" className="text-text-secondary text-right truncate max-w-[200px]">
            {networkMode}
          </Text>
        </Flex>
      </Stack>
    </Box>
  );
}
