'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AmbientAura,
  Box,
  Button,
  Container,
  EmptyState,
  Flex,
  Heading,
  Skeleton,
  Stack,
  Text,
} from '@mp/dying';
import { ArrowRight, Disc3, Download, ImageDown } from 'lucide-react';
import { ListeningCardPreview } from '../../profile/components/ListeningCardPreview';
import { decodeListeningCardShare } from '../../profile/components/listeningCardShare';
import {
  buildListeningCardSvg,
  renderSvgToPngBlob,
  triggerBlobDownload,
  tryFetchImageAsDataUri,
} from '../../profile/components/listeningCardExport';
import { LISTENING_CARD_THEMES } from '../../profile/components/listeningCardThemes';

function SharedListeningCardContent() {
  const searchParams = useSearchParams();
  const raw = searchParams.get('d') ?? '';
  const [exporting, setExporting] = useState(false);

  const decoded = useMemo(() => decodeListeningCardShare(raw), [raw]);

  if (!decoded) {
    return (
      <Container size="md" className="py-16">
        <EmptyState
          icon={<Disc3 className="h-10 w-10" />}
          title="Listening card not found"
          description="This share link is missing or malformed. Ask your friend to generate a fresh link from their GaneGan profile."
        >
          <Link href="/">
            <Button variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
              Open GaneGan
            </Button>
          </Link>
        </EmptyState>
      </Container>
    );
  }

  const theme = LISTENING_CARD_THEMES[decoded.themeId];
  const heroArtUrl =
    decoded.stats.topTracks[0]?.albumArt ??
    decoded.stats.topArtists[0]?.albumArt ??
    null;

  const generateSvg = async () => {
    const artworkDataUri = await tryFetchImageAsDataUri(heroArtUrl);
    return buildListeningCardSvg({
      displayName: decoded.displayName,
      range: decoded.range,
      stats: decoded.stats,
      themeId: decoded.themeId,
      artworkDataUri,
    });
  };

  const handleDownloadSvg = async () => {
    setExporting(true);
    try {
      const svg = await generateSvg();
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      triggerBlobDownload(blob, `ganegan-listening-card-${decoded.range}-${decoded.themeId}.svg`);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const svg = await generateSvg();
      const pngBlob = await renderSvgToPngBlob(svg);
      if (pngBlob) {
        triggerBlobDownload(pngBlob, `ganegan-listening-card-${decoded.range}-${decoded.themeId}.png`);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <Box className="relative min-h-[calc(100vh-4rem)] overflow-hidden py-10 sm:py-16">
      <AmbientAura
        primaryColor={theme.svgAccent}
        secondaryColor={theme.svgAccentSecondary}
        intensity={0.45}
        blur={90}
        className="pointer-events-none opacity-60"
      />
      <Container size="md" className="relative z-10">
        <Stack gap="6" className="mx-auto max-w-2xl">
          <Stack gap="1" className="text-center">
            <Text size="xs" color="tertiary" className="uppercase tracking-widest font-semibold">
              Shared Listening Snapshot
            </Text>
            <Heading as="h1" size="h2" className="tracking-tight">
              {decoded.displayName}&apos;s GaneGan Card
            </Heading>
            <Text size="sm" color="secondary">
              Hover or move your cursor over the card to inspect the 3D spotlight sheen.
            </Text>
          </Stack>

          <ListeningCardPreview
            displayName={decoded.displayName}
            avatarSrc={decoded.avatarSrc}
            range={decoded.range}
            stats={decoded.stats}
            themeId={decoded.themeId}
          />

          <Flex justify="between" align="center" gap="3" wrap="wrap">
            <Flex gap="2">
              <Button
                variant="secondary"
                size="sm"
                disabled={exporting}
                leftIcon={<Download className="h-4 w-4" />}
                onClick={handleDownloadSvg}
              >
                SVG
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={exporting}
                leftIcon={<ImageDown className="h-4 w-4" />}
                onClick={handleDownloadPng}
              >
                PNG
              </Button>
            </Flex>
            <Link href="/">
              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Listen on GaneGan
              </Button>
            </Link>
          </Flex>
        </Stack>
      </Container>
    </Box>
  );
}

export default function SharedListeningCardPage() {
  return (
    <Suspense
      fallback={
        <Container size="md" className="py-16">
          <Skeleton className="mx-auto h-80 max-w-2xl rounded-3xl" />
        </Container>
      }
    >
      <SharedListeningCardContent />
    </Suspense>
  );
}
