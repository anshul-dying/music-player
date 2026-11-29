import type { ProfileStatsRange, ProfileStatsResponse } from '@mp/api-contract';
import {
  LISTENING_CARD_THEMES,
  RANGE_LABEL,
  formatListeningHours,
  formatShortMemberSince,
  normalizeHourlyBars,
  type ListeningCardThemeId,
} from './listeningCardThemes';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function truncateText(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, maxLen - 1)}…`;
}

export async function tryFetchImageAsDataUri(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export interface BuildCardSvgOptions {
  displayName: string;
  range: ProfileStatsRange;
  stats: ProfileStatsResponse;
  themeId: ListeningCardThemeId;
  artworkDataUri?: string | null;
}

export function buildListeningCardSvg({
  displayName,
  range,
  stats,
  themeId,
  artworkDataUri,
}: BuildCardSvgOptions): string {
  const theme = LISTENING_CARD_THEMES[themeId];
  const hours = formatListeningHours(stats.totalListeningSec);
  const topArtist = truncateText(stats.topArtists[0]?.artist ?? 'No streams yet', 28);
  const topTrack = truncateText(stats.topTracks[0]?.title ?? 'No streams yet', 30);
  const memberLabel = formatShortMemberSince(stats.memberSince) ?? 'GaneGan Listener';
  const bars = normalizeHourlyBars(stats.hourlyDistribution);

  const dustMotes = Array.from({ length: 28 }, (_, i) => {
    const cx = ((i * 197 + 43) % 940) + 30;
    const cy = ((i * 131 + 29) % 520) + 30;
    const r = (0.7 + (i % 4) * 0.35).toFixed(2);
    const opacity = (0.08 + (i % 5) * 0.04).toFixed(2);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="${opacity}"/>`;
  }).join('\n    ');

  const barElements = bars
    .map((ratio, idx) => {
      const x = 56 + idx * 14;
      const barH = Math.round(ratio * 42);
      const y = 376 + (42 - barH);
      const opacity = (0.35 + ratio * 0.65).toFixed(2);
      return `<rect x="${x}" y="${y}" width="8" height="${barH}" rx="4" fill="${theme.svgAccent}" opacity="${opacity}"/>`;
    })
    .join('\n    ');

  const artworkBlock = artworkDataUri
    ? `<clipPath id="artClip"><rect x="752" y="122" width="192" height="192" rx="22"/></clipPath>
    <image href="${artworkDataUri}" x="752" y="122" width="192" height="192" preserveAspectRatio="xMidYMid slice" clip-path="url(#artClip)"/>
    <rect x="752" y="122" width="192" height="192" rx="22" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>`
    : `<rect x="752" y="122" width="192" height="192" rx="22" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>
    <circle cx="848" cy="218" r="54" fill="none" stroke="${theme.svgAccent}" stroke-width="10" opacity="0.85"/>
    <circle cx="848" cy="218" r="14" fill="${theme.svgAccent}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="580" viewBox="0 0 1000 580">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.svgBgStops[0]}"/>
      <stop offset="55%" stop-color="${theme.svgBgStops[1]}"/>
      <stop offset="100%" stop-color="${theme.svgBgStops[2]}"/>
    </linearGradient>
    <radialGradient id="glow" cx="80%" cy="22%" r="60%">
      <stop offset="0%" stop-color="${theme.svgGlow}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${theme.svgGlow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${theme.svgAccentSecondary}"/>
      <stop offset="100%" stop-color="${theme.svgAccent}"/>
    </linearGradient>
    <filter id="filmGrain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="saturate" values="0" in="noise"/>
    </filter>
    <clipPath id="cardClip">
      <rect width="1000" height="580" rx="32"/>
    </clipPath>
  </defs>

  <g clip-path="url(#cardClip)">
    <rect width="1000" height="580" fill="url(#bg)"/>
    <rect width="1000" height="580" fill="url(#glow)"/>
    <rect width="1000" height="580" filter="url(#filmGrain)" opacity="0.085"/>
    ${dustMotes}
  </g>
  <rect x="1.5" y="1.5" width="997" height="577" rx="30.5" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>

  <!-- Header -->
  <g transform="translate(56, 48)">
    <circle cx="15" cy="15" r="15" fill="rgba(255,255,255,0.10)"/>
    <svg x="5" y="5" width="20" height="20" viewBox="0 0 100 100" fill="none">
      <path d="M76 28.1 A34 34 0 1 0 84 50 L58 50" stroke="#fafafa" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="49.931" cy="49.834" r="10" fill="#fafafa"/>
      <rect x="42.227" y="27.626" width="7.323" height="23" rx="4.5" fill="#fafafa" transform="matrix(0.989099, 0.147252, -0.147252, 0.989099, 10.33844, 0.008403)"/>
      <ellipse cx="49.868" cy="49.736" rx="4.881" ry="4.881" fill="${theme.svgAccentSecondary}" stroke="#fafafa" stroke-width="1"/>
      <rect x="40.383" y="16.779" width="7.003" height="13.969" rx="4.5" fill="#fafafa" transform="matrix(-0.733636, 0.679543, -0.679543, -0.733636, 108.867394, 21.031641)"/>
    </svg>
    <text x="42" y="20" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="700" letter-spacing="1.8">GANEGAN AUDIO</text>
  </g>
  <rect x="816" y="45" width="128" height="32" rx="16" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
  <text x="880" y="66" text-anchor="middle" fill="#e4e4e7" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600">${escapeXml(RANGE_LABEL[range])}</text>

  <!-- Identity -->
  <text x="56" y="148" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="42" font-weight="800">${escapeXml(truncateText(displayName, 24))}</text>
  <text x="56" y="178" fill="#a1a1aa" font-family="system-ui,-apple-system,sans-serif" font-size="15" font-weight="500">${escapeXml(memberLabel)} · Listening Snapshot</text>

  <!-- Artwork -->
  ${artworkBlock}

  <!-- Hero Metrics -->
  <text x="56" y="268" fill="${theme.svgAccent}" font-family="system-ui,-apple-system,sans-serif" font-size="52" font-weight="800">${hours}</text>
  <text x="56" y="294" fill="#a1a1aa" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600" letter-spacing="0.8">LISTENED</text>

  <text x="246" y="268" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="52" font-weight="800">${stats.totalStreams}</text>
  <text x="246" y="294" fill="#a1a1aa" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600" letter-spacing="0.8">STREAMS</text>

  <text x="436" y="268" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="52" font-weight="800">${stats.currentStreakDays}d</text>
  <text x="436" y="294" fill="#a1a1aa" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600" letter-spacing="0.8">STREAK</text>

  <text x="596" y="268" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="52" font-weight="800">${stats.uniqueArtists}</text>
  <text x="596" y="294" fill="#a1a1aa" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600" letter-spacing="0.8">ARTISTS</text>

  <!-- 24h Rhythm -->
  <text x="56" y="358" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" letter-spacing="1.4">24H LISTENING RHYTHM</text>
  ${barElements}

  <!-- Divider -->
  <line x1="56" y1="448" x2="944" y2="448" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>

  <!-- Top Artist & Top Track -->
  <text x="56" y="484" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" letter-spacing="1.4">TOP ARTIST</text>
  <text x="56" y="514" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="700">${escapeXml(topArtist)}</text>

  <text x="420" y="484" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" letter-spacing="1.4">TOP TRACK</text>
  <text x="420" y="514" fill="#fafafa" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="700">${escapeXml(topTrack)}</text>

  <!-- Telemetry -->
  <text x="944" y="514" text-anchor="end" fill="#71717a" font-family="system-ui,-apple-system,sans-serif" font-size="12" font-weight="500">${stats.telemetry.avgBitrateKbps} kbps · ${stats.telemetry.opusItag251Pct}% Opus</text>
</svg>`;
}

export async function renderSvgToPngBlob(svg: string, width = 2000, height = 1160): Promise<Blob | null> {
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
