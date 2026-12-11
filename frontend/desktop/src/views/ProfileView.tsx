import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, EmptyState, Skeleton, Stack } from '@mp/dying';
import type { ProfileStatsRange, ProfileStatsResponse } from '@mp/api-contract';
import { LogIn, User } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { useAuthStore } from '../stores/auth';
import { useNavStore } from '../stores/nav';
import { QueryState } from '../components/QueryState';
import { ProfileAnalyticsSection } from '../components/profile/ProfileAnalyticsSection';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { ProfileLeaderboards } from '../components/profile/ProfileLeaderboards';
import { ShareListeningCardModal } from '../components/profile/ShareListeningCardModal';

export function ProfileView() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavStore((s) => s.navigate);
  const [range, setRange] = useState<ProfileStatsRange>('30d');
  const [shareOpen, setShareOpen] = useState(false);

  const query = useQuery({
    queryKey: ['profile-stats', range],
    queryFn: () => apiFetch<ProfileStatsResponse>(`/api/profile/stats?range=${range}`),
    enabled: isAuthenticated,
  });

  if (!isAuthenticated || !user) {
    return (
      <EmptyState
        icon={<User size={32} className="text-text-tertiary" />}
        title="Sign in to view your listening profile"
        description="Your 365-day listening heatmap, streaks, top tracks, and audio telemetry are synced to your GaneGan account."
        actionSlot={
          <Button variant="primary" leftIcon={<LogIn className="h-4 w-4" />} onClick={() => navigate({ name: 'login' })}>
            Sign In
          </Button>
        }
      />
    );
  }

  return (
    <Stack gap="6">
      <ProfileHeader
        displayName={user.name}
        email={user.email}
        avatarSrc={user.image ?? undefined}
        range={range}
        onRangeChange={setRange}
        stats={query.data ?? null}
        onShare={() => {
          if (query.data) setShareOpen(true);
        }}
        onSignOut={async () => {
          await logout();
          navigate({ name: 'home' });
        }}
      />

      {query.data && (
        <ShareListeningCardModal
          open={shareOpen}
          onOpenChange={setShareOpen}
          displayName={user.name}
          avatarSrc={user.image ?? undefined}
          range={range}
          stats={query.data}
        />
      )}

      <QueryState
        {...query}
        loadingFallback={
          <Stack gap="6">
            <Skeleton className="h-48 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </Stack>
        }
        onRetry={() => void query.refetch()}
        onGoHome={() => navigate({ name: 'home' })}
      >
        {(stats) => (
          <Stack gap="6">
            <ProfileAnalyticsSection stats={stats} />
            <ProfileLeaderboards stats={stats} />
          </Stack>
        )}
      </QueryState>
    </Stack>
  );
}
