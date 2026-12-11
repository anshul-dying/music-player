import { useState } from 'react';
import {
  Avatar, Badge, Box, BrandSymbolMark, Button, Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, DustGrainBackdrop, Flex, Grainient, Grid,
  Heading, SegmentedControl, Stack, Text, TiltSpotlightCard, useToast,
} from '@mp/dying';
import type { ProfileHourlyBucket, ProfileStatsRange, ProfileStatsResponse } from '@mp/api-contract';
import { Check, Copy, Disc3, Download, Image as ImageIcon, ImageDown } from 'lucide-react';

type ThemeId = 'ember' | 'midnight' | 'aurora' | 'obsidian';

const THEMES: Record<ThemeId, { label: string; grainient: [string, string, string]; spotlight: string; bg: [string, string, string]; accent: string; accent2: string }> = {
  ember: { label: 'Ember', grainient: ['#140908', '#3c1510', '#d6452b'], spotlight: 'rgba(255, 106, 77, 0.20)', bg: ['#0b090a', '#1b0f0e', '#3b1510'], accent: '#FF6A4D', accent2: '#D6452B' },
  midnight: { label: 'Midnight', grainient: ['#090b16', '#1b1742', '#5b42f3'], spotlight: 'rgba(139, 92, 246, 0.22)', bg: ['#080912', '#13132b', '#2b1e5c'], accent: '#A78BFA', accent2: '#6366F1' },
  aurora: { label: 'Aurora', grainient: ['#071210', '#0d2b26', '#10b981'], spotlight: 'rgba(52, 211, 153, 0.20)', bg: ['#070e0d', '#0c211e', '#103b33'], accent: '#34D399', accent2: '#059669' },
  obsidian: { label: 'Obsidian', grainient: ['#09090b', '#18181b', '#3f3f46'], spotlight: 'rgba(255, 255, 255, 0.16)', bg: ['#09090b', '#141418', '#27272a'], accent: '#F4F4F5', accent2: '#A1A1AA' },
};

const THEME_OPTIONS: { value: ThemeId; label: string }[] = [
  { value: 'ember', label: 'Ember' },
  { value: 'midnight', label: 'Midnight' },
  { value: 'aurora', label: 'Aurora' },
  { value: 'obsidian', label: 'Obsidian' },
];

const RANGE_LABEL: Record<ProfileStatsRange, string> = {
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  '1y': 'This Year',
  all: 'All Time',
};

const formatHours = (sec: number) => (sec / 3600 >= 100 ? `${Math.round(sec / 3600)}h` : `${(sec / 3600).toFixed(1)}h`);
const escXml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const trunc = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1)}…`);

function normalizeBars(buckets: ProfileHourlyBucket[]): number[] {
  const counts = Array.from({ length: 24 }, (_, h) => buckets.find((b) => b.hour === h)?.count ?? 0);
  const max = Math.max(...counts, 1);
  return counts.map((c) => Math.max(0.12, c / max));
}

function formatMemberSince(iso: string | null): string {
  if (!iso) return 'GaneGan Listener';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'GaneGan Listener' : `Member since ${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
}

function buildCardSvg(displayName: string, range: ProfileStatsRange, stats: ProfileStatsResponse, themeId: ThemeId): string {
  const t = THEMES[themeId];
  const hours = formatHours(stats.totalListeningSec);
  const topArtist = trunc(stats.topArtists[0]?.artist ?? 'No streams yet', 28);
  const topTrack = trunc(stats.topTracks[0]?.title ?? 'No streams yet', 30);
  const bars = normalizeBars(stats.hourlyDistribution)
    .map((r, i) => {
      const h = Math.round(r * 42);
      return `<rect x="${56 + i * 14}" y="${376 + (42 - h)}" width="8" height="${h}" rx="4" fill="${t.accent}" opacity="${(0.35 + r * 0.65).toFixed(2)}"/>`;
    })
    .join('');

  const metrics = [
    { label: 'LISTENED', value: hours, x: 56, color: t.accent },
    { label: 'STREAMS', value: String(stats.totalStreams), x: 246, color: '#fafafa' },
    { label: 'STREAK', value: `${stats.currentStreakDays}d`, x: 436, color: '#fafafa' },
    { label: 'ARTISTS', value: String(stats.uniqueArtists), x: 596, color: '#fafafa' },
  ];
  const metricXml = metrics
    .map((m) => `<text x="${m.x}" y="268" fill="${m.color}" font-family="system-ui,-apple-system,sans-serif" font-size="52" font-weight="800">${m.value}</text><text x="${m.x}" y="294" fill="#a1a1aa" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600">${m.label}</text>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="580" viewBox="0 0 1000 580">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${t.bg[0]}"/><stop offset="55%" stop-color="${t.bg[1]}"/><stop offset="100%" stop-color="${t.bg[2]}"/></linearGradient>
    <radialGradient id="glow" cx="80%" cy="22%" r="60%"><stop offset="0%" stop-color="${t.accent}" stop-opacity="0.28"/><stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1000" height="580" rx="32" fill="url(#bg)"/>
  <rect width="1000" height="580" rx="32" fill="url(#glow)"/>
  <rect x="1.5" y="1.5" width="997" height="577" rx="30.5" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>
  <text x="56" y="68" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="700" letter-spacing="1.8">GANEGAN AUDIO</text>
  <rect x="816" y="45" width="128" height="32" rx="16" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)"/>
  <text x="880" y="66" text-anchor="middle" fill="#e4e4e7" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600">${escXml(RANGE_LABEL[range])}</text>
  <text x="56" y="148" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="42" font-weight="800">${escXml(trunc(displayName, 24))}</text>
  <text x="56" y="178" fill="#a1a1aa" font-family="system-ui,-apple-system,sans-serif" font-size="15" font-weight="500">${escXml(formatMemberSince(stats.memberSince))} · Listening Snapshot</text>
  ${metricXml}
  <text x="56" y="358" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" letter-spacing="1.4">24H LISTENING RHYTHM</text>
  ${bars}
  <line x1="56" y1="448" x2="944" y2="448" stroke="rgba(255,255,255,0.10)"/>
  <text x="56" y="484" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700">TOP ARTIST</text>
  <text x="56" y="514" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="700">${escXml(topArtist)}</text>
  <text x="420" y="484" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700">TOP TRACK</text>
  <text x="420" y="514" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="700">${escXml(topTrack)}</text>
  <text x="944" y="514" text-anchor="end" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="12" font-weight="500">${stats.telemetry.avgBitrateKbps} kbps · ${stats.telemetry.opusItag251Pct}% Opus</text>
</svg>`;
}

async function svgToPngBlob(svg: string): Promise<Blob | null> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 2000, 1160);
    return await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface ShareListeningCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayName: string;
  avatarSrc?: string;
  range: ProfileStatsRange;
  stats: ProfileStatsResponse;
}

export function ShareListeningCardModal({ open, onOpenChange, displayName, avatarSrc, range, stats }: ShareListeningCardModalProps) {
  const { toast } = useToast();
  const [themeId, setThemeId] = useState<ThemeId>('ember');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [exporting, setExporting] = useState(false);

  const theme = THEMES[themeId];
  const topArtist = stats.topArtists[0];
  const topTrack = stats.topTracks[0];
  const heroArt = topTrack?.albumArt ?? topArtist?.albumArt ?? null;
  const hourlyBars = normalizeBars(stats.hourlyDistribution);

  const handleCopyText = async () => {
    const summary = `GaneGan Listening Card (${RANGE_LABEL[range]})\n${displayName}: ${formatHours(stats.totalListeningSec)} · ${stats.totalStreams} streams · ${stats.currentStreakDays}d streak\nTop Artist: ${topArtist?.artist ?? 'N/A'}\nTop Track: ${topTrack?.title ?? 'N/A'}`;
    await navigator.clipboard.writeText(summary);
    setCopiedText(true);
    toast({ title: 'Listening card summary copied', variant: 'success' });
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleCopyImage = async () => {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return;
    setExporting(true);
    try {
      const png = await svgToPngBlob(buildCardSvg(displayName, range, stats, themeId));
      if (!png) return;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      setCopiedImage(true);
      toast({ title: 'Listening card image copied', variant: 'success' });
      setTimeout(() => setCopiedImage(false), 2000);
    } catch {
      toast({ title: 'Could not copy image to clipboard', variant: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadSvg = () => {
    const svg = buildCardSvg(displayName, range, stats, themeId);
    downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `ganegan-listening-card-${range}-${themeId}.svg`);
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const png = await svgToPngBlob(buildCardSvg(displayName, range, stats, themeId));
      if (png) downloadBlob(png, `ganegan-listening-card-${range}-${themeId}.png`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Share Listening Card</DialogTitle>
          <DialogDescription>Customize your card style, hover to inspect the 3D sheen, and export or copy.</DialogDescription>
        </DialogHeader>

        <Stack gap="4">
          <Flex justify="between" align="center" gap="3" wrap="wrap">
            <Text size="xs" color="secondary" weight="medium">Card Theme</Text>
            <SegmentedControl value={themeId} onValueChange={(v) => setThemeId(v as ThemeId)} options={THEME_OPTIONS} size="sm" />
          </Flex>

          <TiltSpotlightCard maxTilt={7} scaleOnHover={1.012} spotlightColor={theme.spotlight} className="bg-canvas p-5 sm:p-6">
            <Box className="pointer-events-none absolute inset-0 z-0">
              <Grainient colors={theme.grainient} type="radial" angle={40} speed={0.55} flow={0.7} silk={0.45} softness={0.95} grainAmount={0.06} interactive={false} className="opacity-85" />
            </Box>
            <Box className="pointer-events-none absolute inset-0 z-0">
              <DustGrainBackdrop density={22} grainOpacity={0.035} particleOpacity={0.28} />
            </Box>

            <Stack gap="5" className="relative z-10">
              <Flex justify="between" align="center" gap="3">
                <Flex align="center" gap="2">
                  <Box className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-elevated/60 text-text-primary backdrop-blur-md">
                    <BrandSymbolMark size={18} />
                  </Box>
                  <Text size="xs" weight="bold" className="tracking-widest text-text-primary uppercase">GaneGan Audio</Text>
                </Flex>
                <Badge variant="glass" size="sm">{RANGE_LABEL[range]}</Badge>
              </Flex>

              <Flex justify="between" align="center" gap="4">
                <Stack gap="3" className="min-w-0 flex-1">
                  <Flex align="center" gap="3" className="min-w-0">
                    <Avatar src={avatarSrc} fallback={(displayName || 'G')[0].toUpperCase()} size="md" className="ring-2 ring-border-subtle shadow-lg" />
                    <Stack gap="0" className="min-w-0">
                      <Heading as="h3" size="h3" className="truncate tracking-tight">{displayName}</Heading>
                      <Text size="xs" color="secondary" className="truncate">{formatMemberSince(stats.memberSince)} · Listening Snapshot</Text>
                    </Stack>
                  </Flex>

                  <Grid cols={4} gap="3" className="pt-1">
                    <Stack gap="0">
                      <Heading as="h4" size="h4" className="text-brand-primary tabular-nums">{formatHours(stats.totalListeningSec)}</Heading>
                      <Text size="xs" color="tertiary" className="uppercase tracking-wider">Listened</Text>
                    </Stack>
                    <Stack gap="0">
                      <Heading as="h4" size="h4" className="tabular-nums">{stats.totalStreams}</Heading>
                      <Text size="xs" color="tertiary" className="uppercase tracking-wider">Streams</Text>
                    </Stack>
                    <Stack gap="0">
                      <Heading as="h4" size="h4" className="tabular-nums">{stats.currentStreakDays}d</Heading>
                      <Text size="xs" color="tertiary" className="uppercase tracking-wider">Streak</Text>
                    </Stack>
                    <Stack gap="0">
                      <Heading as="h4" size="h4" className="tabular-nums">{stats.uniqueArtists}</Heading>
                      <Text size="xs" color="tertiary" className="uppercase tracking-wider">Artists</Text>
                    </Stack>
                  </Grid>
                </Stack>

                <Box className="relative hidden h-28 w-28 shrink-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface/60 shadow-2xl sm:flex sm:items-center sm:justify-center">
                  {heroArt ? <img src={heroArt} alt={topTrack?.title ?? topArtist?.artist ?? 'Top artwork'} className="h-full w-full object-cover" /> : <Disc3 className="h-12 w-12 text-text-tertiary" />}
                </Box>
              </Flex>

              <Stack gap="2">
                <Flex justify="between" align="center">
                  <Text size="xs" color="tertiary" className="uppercase tracking-wider font-semibold">24h Listening Rhythm</Text>
                  <Text size="xs" color="tertiary" className="tabular-nums">{stats.telemetry.avgBitrateKbps} kbps · {stats.telemetry.opusItag251Pct}% Opus</Text>
                </Flex>
                <svg viewBox="0 0 288 32" className="h-7 w-full text-brand-primary" aria-label="24-hour listening activity distribution">
                  {hourlyBars.map((r, idx) => {
                    const h = Math.max(4, Math.round(r * 28));
                    return <rect key={idx} x={idx * 12 + 2} y={30 - h} width={7} height={h} rx={3.5} fill="currentColor" fillOpacity={0.35 + r * 0.65} />;
                  })}
                </svg>
              </Stack>

              <Grid cols={2} gap="4" className="border-t border-border-subtle pt-4">
                <Stack gap="0" className="min-w-0">
                  <Text size="xs" color="tertiary" className="uppercase tracking-wider">Top Artist</Text>
                  <Text size="sm" weight="semibold" className="truncate">{topArtist?.artist ?? 'No streams yet'}</Text>
                </Stack>
                <Stack gap="0" className="min-w-0">
                  <Text size="xs" color="tertiary" className="uppercase tracking-wider">Top Track</Text>
                  <Text size="sm" weight="semibold" className="truncate">{topTrack?.title ?? 'No streams yet'}</Text>
                </Stack>
              </Grid>
            </Stack>
          </TiltSpotlightCard>
        </Stack>

        <DialogFooter className="gap-2 sm:justify-between">
          <Flex gap="2" wrap="wrap">
            <Button variant="secondary" size="sm" leftIcon={copiedText ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={handleCopyText}>
              {copiedText ? 'Copied' : 'Copy Text'}
            </Button>
            <Button variant="secondary" size="sm" disabled={exporting} leftIcon={copiedImage ? <Check className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />} onClick={handleCopyImage}>
              {copiedImage ? 'Image Copied' : 'Copy Image'}
            </Button>
          </Flex>
          <Flex gap="2">
            <Button variant="secondary" size="sm" disabled={exporting} leftIcon={<Download className="h-4 w-4" />} onClick={handleDownloadSvg}>SVG</Button>
            <Button variant="primary" size="sm" disabled={exporting} leftIcon={<ImageDown className="h-4 w-4" />} onClick={handleDownloadPng}>PNG</Button>
          </Flex>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
