'use client';

import React, { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Flex,
  SegmentedControl,
  Stack,
  Text,
} from '@mp/dying';
import type { ProfileStatsRange, ProfileStatsResponse } from '@mp/api-contract';
import { Check, Copy, Download, Image as ImageIcon, ImageDown, Link2 } from 'lucide-react';
import { ListeningCardPreview } from './ListeningCardPreview';
import { buildListeningCardShareUrl } from './listeningCardShare';
import {
  buildListeningCardSvg,
  renderSvgToPngBlob,
  triggerBlobDownload,
  tryFetchImageAsDataUri,
} from './listeningCardExport';
import {
  RANGE_LABEL,
  THEME_OPTIONS,
  formatListeningHours,
  type ListeningCardThemeId,
} from './listeningCardThemes';

export interface ShareListeningCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayName: string;
  avatarSrc?: string;
  range: ProfileStatsRange;
  stats: ProfileStatsResponse;
}

export function ShareListeningCardModal({
  open,
  onOpenChange,
  displayName,
  avatarSrc,
  range,
  stats,
}: ShareListeningCardModalProps) {
  const [themeId, setThemeId] = useState<ListeningCardThemeId>('ember');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [exporting, setExporting] = useState(false);

  const heroArtUrl = stats.topTracks[0]?.albumArt ?? stats.topArtists[0]?.albumArt ?? null;

  const generateSvgWithArtwork = async () => {
    const artworkDataUri = await tryFetchImageAsDataUri(heroArtUrl);
    return buildListeningCardSvg({
      displayName,
      range,
      stats,
      themeId,
      artworkDataUri,
    });
  };

  const handleDownloadSvg = async () => {
    setExporting(true);
    try {
      const svg = await generateSvgWithArtwork();
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      triggerBlobDownload(blob, `ganegan-listening-card-${range}-${themeId}.svg`);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const svg = await generateSvgWithArtwork();
      const pngBlob = await renderSvgToPngBlob(svg);
      if (pngBlob) {
        triggerBlobDownload(pngBlob, `ganegan-listening-card-${range}-${themeId}.png`);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return;
    setExporting(true);
    try {
      const svg = await generateSvgWithArtwork();
      const pngBlob = await renderSvgToPngBlob(svg);
      if (!pngBlob) return;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setCopiedImage(true);
      setTimeout(() => setCopiedImage(false), 2000);
    } catch {
      // Clipboard image write may be blocked in some browsers
    } finally {
      setExporting(false);
    }
  };

  const handleCopyLink = async () => {
    const shareUrl = buildListeningCardShareUrl(
      window.location.origin,
      displayName,
      range,
      themeId,
      stats,
      avatarSrc,
    );
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopySummary = async () => {
    const hours = formatListeningHours(stats.totalListeningSec);
    const topArtist = stats.topArtists[0]?.artist ?? 'N/A';
    const topTrack = stats.topTracks[0]?.title ?? 'N/A';
    const summary = `GaneGan Listening Card (${RANGE_LABEL[range]})\n${displayName}: ${hours} · ${stats.totalStreams} streams · ${stats.currentStreakDays}d streak\nTop Artist: ${topArtist}\nTop Track: ${topTrack}`;
    await navigator.clipboard.writeText(summary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Share Listening Card</DialogTitle>
          <DialogDescription>
            Customize your card style, hover to inspect the 3D sheen, and export or copy.
          </DialogDescription>
        </DialogHeader>

        <Stack gap="4">
          <Flex justify="between" align="center" gap="3" wrap="wrap">
            <Text size="xs" color="secondary" weight="medium">
              Card Theme
            </Text>
            <SegmentedControl
              value={themeId}
              onValueChange={(v) => setThemeId(v as ListeningCardThemeId)}
              options={THEME_OPTIONS}
              size="sm"
            />
          </Flex>

          <ListeningCardPreview
            displayName={displayName}
            avatarSrc={avatarSrc}
            range={range}
            stats={stats}
            themeId={themeId}
          />
        </Stack>

        <DialogFooter className="gap-2 sm:justify-between">
          <Flex gap="2" wrap="wrap">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              onClick={handleCopyLink}
            >
              {copiedLink ? 'Link Copied' : 'Copy Link'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={copiedSummary ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              onClick={handleCopySummary}
            >
              {copiedSummary ? 'Copied' : 'Copy Text'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={exporting}
              leftIcon={copiedImage ? <Check className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
              onClick={handleCopyImage}
            >
              {copiedImage ? 'Image Copied' : 'Copy Image'}
            </Button>
          </Flex>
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
              variant="primary"
              size="sm"
              disabled={exporting}
              leftIcon={<ImageDown className="h-4 w-4" />}
              onClick={handleDownloadPng}
            >
              PNG
            </Button>
          </Flex>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
