import { Avatar, Box, Button, Tooltip } from '@mp/dying';
import { LogIn } from 'lucide-react';
import { useAuthStore } from '../../stores/auth';
import { useNavStore } from '../../stores/nav';

export function AccountMenu() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const navigate = useNavStore((s) => s.navigate);

  if (!isAuthenticated || !user) {
    return (
      <Button
        variant="primary"
        size="sm"
        leftIcon={<LogIn className="h-3.5 w-3.5" />}
        onClick={() => navigate({ name: 'login' })}
      >
        Sign In
      </Button>
    );
  }

  const displayName = user.name || user.email || 'User';
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <Tooltip content={`Profile: ${displayName}`}>
      <Box
        role="button"
        tabIndex={0}
        aria-label={`Profile: ${displayName}`}
        onClick={() => navigate({ name: 'profile' })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate({ name: 'profile' });
          }
        }}
        className="cursor-pointer select-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        <Avatar src={user.image ?? undefined} alt={displayName} fallback={initials} size="sm" />
      </Box>
    </Tooltip>
  );
}