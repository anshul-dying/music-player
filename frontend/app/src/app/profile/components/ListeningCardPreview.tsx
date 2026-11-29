'use client';

import React from 'react';
import {
  Avatar,
  Badge,
  Box,
  BrandSymbolMark,
  DustGrainBackdrop,
  Flex,
  Grainient,
  Grid,
  Heading,
  Stack,
  Text,
  TiltSpotlightCard,
} from '@mp/dying';
import type { ProfileStatsRange, ProfileStatsResponse } from '@mp/api-contract';
import { Disc3 } from 'lucide-react';
import {
  LISTENING_CARD_THEMES,
  RANGE_LABEL,
  formatListeningHours,
  formatShortMemberSince,
  normalizeHourlyBars,
  type ListeningCardThemeId,
} from './listeningCardThemes';

export interface ListeningCardPreviewProps {
  displayName: string;
  avatarSrc?: string;
  range: ProfileStatsRange;
  stats: ProfileStatsResponse;
  themeId: ListeningCardThemeId;
}

export function ListeningCardPreview({
  displayName,
  avatarSrc,
  range,
  stats,
  themeId,
}: ListeningCardPreviewProps) {
  const theme = LISTENING_CARD_THEMES[themeId];
  const topArtist = stats.topArtists[0];
  const topTrack = stats.topTracks[0];
  const heroArt = topTrack?.albumArt ?? topArtist?.albumArt ?? null;
  const memberLabel = formatShortMemberSince(stats.memberSince) ?? 'GaneGan Listener';
  const hourlyBars = normalizeHourlyBars(stats.hourlyDistribution);

  return (
    <TiltSpotlightCard
      maxTilt={7}
      scaleOnHover={1.012}
      spotlightColor={theme.spotlightColor}
      className="bg-canvas p-5 sm:p-6"
    >
      <Box className="pointer-events-none absolute inset-0 z-0">
        <Grainient
          colors={theme.grainientColors}
          type="radial"
          angle={40}
          speed={0.55}
          flow={0.7}
          silk={0.45}
          softness={0.95}
          grainAmount={0.06}
          interactive={false}
          className="opacity-85"
        />
      </Box>
      <Box className="pointer-events-none absolute inset-0 z-0">
        <DustGrainBackdrop
          density={22}
          grainOpacity={0.035}
          particleOpacity={0.28}
        />
      </Box>

      <Stack gap="5" className="relative z-10">
        {/* Card Header */}
        <Flex justify="between" align="center" gap="3">
          <Flex align="center" gap="2">
            <Box className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-text-primary backdrop-blur-md">
              <BrandSymbolMark size={18} />
            </Box>
            <Text size="xs" weight="bold" className="tracking-widest text-text-primary uppercase">
              GaneGan Audio
            </Text>
          </Flex>
          <Badge variant="glass" size="sm">
            {RANGE_LABEL[range]}
          </Badge>
        </Flex>

        {/* Identity + Hero Artwork */}
        <Flex justify="between" align="center" gap="4">
          <Stack gap="3" className="min-w-0 flex-1">
            <Flex align="center" gap="3" className="min-w-0">
              <Avatar
                src={avatarSrc}
                fallback={(displayName || 'G')[0].toUpperCase()}
                size="md"
                className="ring-2 ring-white/15 shadow-lg"
              />
              <Stack gap="0" className="min-w-0">
                <Heading as="h3" size="h3" className="truncate tracking-tight">
                  {displayName}
                </Heading>
                <Text size="xs" color="secondary" className="truncate">
                  {memberLabel} · Listening Snapshot
                </Text>
              </Stack>
            </Flex>

            {/* 4-Col Hero Metrics */}
            <Grid cols={4} gap="3" className="pt-1">
              <Stack gap="0">
                <Heading as="h4" size="h4" className="text-brand-primary tabular-nums">
                  {formatListeningHours(stats.totalListeningSec)}
                </Heading>
                <Text size="xs" color="tertiary" className="uppercase tracking-wider">
                  Listened
                </Text>
              </Stack>
              <Stack gap="0">
                <Heading as="h4" size="h4" className="tabular-nums">
                  {stats.totalStreams}
                </Heading>
                <Text size="xs" color="tertiary" className="uppercase tracking-wider">
                  Streams
                </Text>
              </Stack>
              <Stack gap="0">
                <Heading as="h4" size="h4" className="tabular-nums">
                  {stats.currentStreakDays}d
                </Heading>
                <Text size="xs" color="tertiary" className="uppercase tracking-wider">
                  Streak
                </Text>
              </Stack>
              <Stack gap="0">
                <Heading as="h4" size="h4" className="tabular-nums">
                  {stats.uniqueArtists}
                </Heading>
                <Text size="xs" color="tertiary" className="uppercase tracking-wider">
                  Artists
                </Text>
              </Stack>
            </Grid>
          </Stack>

          {/* Artwork Frame */}
          <Box className="relative hidden h-28 w-28 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-surface/60 shadow-2xl sm:flex sm:items-center sm:justify-center">
            {heroArt ? (
              <img
                src={heroArt}
                alt={topTrack?.title ?? topArtist?.artist ?? 'Top artwork'}
                className="h-full w-full object-cover"
              />
            ) : (
              <Disc3 className="h-12 w-12 text-text-tertiary" />
            )}
          </Box>
        </Flex>

        {/* 24h Listening Rhythm Sparkline */}
        <Stack gap="2">
          <Flex justify="between" align="center">
            <Text size="xs" color="tertiary" className="uppercase tracking-wider font-semibold">
              24h Listening Rhythm
            </Text>
            <Text size="xs" color="tertiary" className="tabular-nums">
              {stats.telemetry.avgBitrateKbps} kbps · {stats.telemetry.opusItag251Pct}% Opus
            </Text>
          </Flex>
          <svg
            viewBox="0 0 288 32"
            className="h-7 w-full text-brand-primary"
            aria-label="24-hour listening activity distribution"
          >
            {hourlyBars.map((ratio, idx) => {
              const barHeight = Math.max(4, Math.round(ratio * 28));
              const y = 30 - barHeight;
              return (
                <rect
                  key={idx}
                  x={idx * 12 + 2}
                  y={y}
                  width={7}
                  height={barHeight}
                  rx={3.5}
                  fill="currentColor"
                  fillOpacity={0.35 + ratio * 0.65}
                />
              );
            })}
          </svg>
        </Stack>

        {/* Top Artist & Top Track Footer */}
        <Grid cols={2} gap="4" className="border-t border-white/10 pt-4">
          <Stack gap="0" className="min-w-0">
            <Text size="xs" color="tertiary" className="uppercase tracking-wider">
              Top Artist
            </Text>
            <Text size="sm" weight="semibold" className="truncate">
              {topArtist?.artist ?? 'No streams yet'}
            </Text>
          </Stack>
          <Stack gap="0" className="min-w-0">
            <Text size="xs" color="tertiary" className="uppercase tracking-wider">
              Top Track
            </Text>
            <Text size="sm" weight="semibold" className="truncate">
              {topTrack?.title ?? 'No streams yet'}
            </Text>
          </Stack>
        </Grid>
      </Stack>
    </TiltSpotlightCard>
  );
}
