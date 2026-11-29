import type { ProfileHourlyBucket, ProfileStatsRange } from '@mp/api-contract';

export type ListeningCardThemeId = 'ember' | 'midnight' | 'aurora' | 'obsidian';

export interface ListeningCardTheme {
  id: ListeningCardThemeId;
  label: string;
  grainientColors: [string, string, string];
  spotlightColor: string;
  svgBgStops: [string, string, string];
  svgAccent: string;
  svgAccentSecondary: string;
  svgGlow: string;
}

export const LISTENING_CARD_THEMES: Record<ListeningCardThemeId, ListeningCardTheme> = {
  ember: {
    id: 'ember',
    label: 'Ember',
    grainientColors: ['#140908', '#3c1510', '#d6452b'],
    spotlightColor: 'rgba(255, 106, 77, 0.20)',
    svgBgStops: ['#0b090a', '#1b0f0e', '#3b1510'],
    svgAccent: '#FF6A4D',
    svgAccentSecondary: '#D6452B',
    svgGlow: '#FF6A4D',
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    grainientColors: ['#090b16', '#1b1742', '#5b42f3'],
    spotlightColor: 'rgba(139, 92, 246, 0.22)',
    svgBgStops: ['#080912', '#13132b', '#2b1e5c'],
    svgAccent: '#A78BFA',
    svgAccentSecondary: '#6366F1',
    svgGlow: '#8B5CF6',
  },
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    grainientColors: ['#071210', '#0d2b26', '#10b981'],
    spotlightColor: 'rgba(52, 211, 153, 0.20)',
    svgBgStops: ['#070e0d', '#0c211e', '#103b33'],
    svgAccent: '#34D399',
    svgAccentSecondary: '#059669',
    svgGlow: '#10B981',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    grainientColors: ['#09090b', '#18181b', '#3f3f46'],
    spotlightColor: 'rgba(255, 255, 255, 0.16)',
    svgBgStops: ['#09090b', '#141418', '#27272a'],
    svgAccent: '#F4F4F5',
    svgAccentSecondary: '#A1A1AA',
    svgGlow: '#E4E4E7',
  },
};

export const THEME_OPTIONS: { value: ListeningCardThemeId; label: string }[] = [
  { value: 'ember', label: 'Ember' },
  { value: 'midnight', label: 'Midnight' },
  { value: 'aurora', label: 'Aurora' },
  { value: 'obsidian', label: 'Obsidian' },
];

export const RANGE_LABEL: Record<ProfileStatsRange, string> = {
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  '1y': 'This Year',
  all: 'All Time',
};

export function formatListeningHours(totalSec: number): string {
  const hours = totalSec / 3600;
  if (hours >= 100) return `${Math.round(hours)}h`;
  return `${hours.toFixed(1)}h`;
}

export function formatShortMemberSince(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `Member since ${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
}

export function normalizeHourlyBars(buckets: ProfileHourlyBucket[]): number[] {
  const counts = Array.from({ length: 24 }, (_, hour) => {
    const match = buckets.find((b) => b.hour === hour);
    return match ? match.count : 0;
  });
  const max = Math.max(...counts, 1);
  return counts.map((c) => Math.max(0.12, c / max));
}
