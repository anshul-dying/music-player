import type { ReactNode } from 'react';
import { Badge, Box, Button, Flex, Heading, IconButton, Stack, Text, getHighResArtworkUrl } from '@mp/dying';
import { Disc3, Pause, Play, Share2, Shuffle } from 'lucide-react';

export interface CollectionHeaderProps {
  kicker: string;
  title: string;
  coverUrl?: string;
  roundCover?: boolean;
  meta?: ReactNode;
  description?: string;
  playLabel?: string;
  isPlaying?: boolean;
  onPlay?: () => void;
  onShuffle?: () => void;
  onShare?: () => void;
}

/** Big cover, title, and pill action buttons at the top of an album, playlist or artist page. */
export function CollectionHeader({
  kicker,
  title,
  coverUrl,
  roundCover = false,
  meta,
  description,
  playLabel = 'Play',
  isPlaying = false,
  onPlay,
  onShuffle,
  onShare,
}: CollectionHeaderProps) {
  return (
    <Flex
      gap="6"
      className="flex-col sm:flex-row items-center sm:items-end mb-6 pb-8 border-b border-border-subtle"
    >
      <Box
        className={`relative w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64 overflow-hidden border border-border-subtle bg-surface shrink-0 shadow-2xl ${
          roundCover ? 'rounded-full' : 'rounded-2xl'
        }`}
      >
        {coverUrl ? (
          <img
            src={getHighResArtworkUrl(coverUrl, 544)}
            alt={title}
            className="w-full h-full object-cover"
          />
        ) : (
          <Flex align="center" justify="center" className="w-full h-full text-text-tertiary">
            <Disc3 size={48} />
          </Flex>
        )}
      </Box>

      <Stack gap="3" className="min-w-0 flex-1 text-center sm:text-left">
        <Badge variant="glass" className="w-fit self-center sm:self-start uppercase">
          {kicker}
        </Badge>
        <Heading level={1} className="text-2xl sm:text-4xl md:text-5xl font-black text-text-primary tracking-tight">
          {title}
        </Heading>
        {meta && (
          <Text variant="secondary" size="sm">
            {meta}
          </Text>
        )}
        {description && (
          <Text variant="tertiary" size="sm" className="line-clamp-2 max-w-2xl">
            {description}
          </Text>
        )}
        {(onPlay || onShuffle || onShare) && (
          <Flex align="center" gap="3" className="pt-3 justify-center sm:justify-start flex-wrap">
            {onPlay && (
              <Button
                variant="primary"
                size="lg"
                className="rounded-full font-bold px-7 shadow-xl shadow-white/10 hover:scale-105 active:scale-95 transition-all"
                leftIcon={
                  isPlaying ? (
                    <Pause size={18} className="fill-current" />
                  ) : (
                    <Play size={18} className="fill-current ml-0.5" />
                  )
                }
                onClick={onPlay}
              >
                {isPlaying ? 'Pause' : playLabel}
              </Button>
            )}
            {onShuffle && (
              <Button
                variant="glass"
                size="lg"
                className="rounded-full font-semibold px-5 hover:scale-105 active:scale-95 transition-all"
                leftIcon={<Shuffle size={18} />}
                onClick={onShuffle}
              >
                Shuffle
              </Button>
            )}
            {onShare && (
              <IconButton
                aria-label={`Share ${kicker.toLowerCase()}`}
                variant="glass"
                shape="circle"
                size="lg"
                icon={<Share2 size={19} />}
                onClick={onShare}
              />
            )}
          </Flex>
        )}
      </Stack>
    </Flex>
  );
}
