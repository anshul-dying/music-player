import {
  Avatar,
  Box,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Stack,
  Text,
  Tooltip,
} from '@mp/dying';
import { LogIn, LogOut } from 'lucide-react';
import { useAuthStore } from '../../stores/auth';
import { useNavStore } from '../../stores/nav';

export function AccountMenu() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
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

  const initials = (user.name || user.email).slice(0, 2).toUpperCase();

  return (
    <DropdownMenu>
      <Tooltip content={user.name}>
        <DropdownMenuTrigger asChild>
          <Box
            role="button"
            tabIndex={0}
            aria-label={`Account: ${user.name}`}
            className="cursor-pointer select-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <Avatar src={user.image ?? undefined} alt={user.name} fallback={initials} size="sm" />
          </Box>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="normal-case">
          <Stack gap="0">
            <Text size="sm" weight="medium">{user.name}</Text>
            <Text size="xs" className="text-text-secondary">{user.email}</Text>
          </Stack>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}