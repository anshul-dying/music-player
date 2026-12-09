import type { ReactNode } from 'react';
import { Button, Flex, Heading, Stack, Text, getHighResArtworkUrl } from '@mp/dying';
import { Play, Shuffle } from 'lucide-react';

export interface CollectionHeaderProps {
  kicker: string;
  title: string;
  coverUrl?: string;
  roundCover?: boolean;
  meta?: ReactNode;
  description?: string;
  onPlay?: () => void;
  onShuffle?: () => void;
}

/** Big cover, title and play buttons at the top of an album, playlist or artist page. */
export function CollectionHeader({
  kicker,
  title,
  coverUrl,
  roundCover = false,
  meta,
  description,
  onPlay,
  onShuffle,
}: CollectionHeaderProps) {
  return (
    <Flex gap="8" align="end" className="pb-8">
      {coverUrl && (
        <img
          src={getHighResArtworkUrl(coverUrl, 544)}
          alt=""
          className={`h-52 w-52 shrink-0 object-cover shadow-2xl ${roundCover ? 'rounded-full' : 'rounded-xl'}`}
        />
      )}
      <Stack gap="3" className="min-w-0">
        <Text variant="kicker" size="xs">
          {kicker}
        </Text>
        <Heading level={1} size="h1" truncate>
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
        {(onPlay || onShuffle) && (
          <Flex gap="3" className="pt-2">
            {onPlay && (
              <Button variant="primary" onClick={onPlay}>
                <Play className="h-4 w-4" aria-hidden="true" />
                Play
              </Button>
            )}
            {onShuffle && (
              <Button variant="secondary" onClick={onShuffle}>
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                Shuffle
              </Button>
            )}
          </Flex>
        )}
      </Stack>
    </Flex>
  );
}
