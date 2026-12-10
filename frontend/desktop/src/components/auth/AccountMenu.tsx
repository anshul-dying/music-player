import {
  Avatar,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Text,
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
        variant="outline"
        size="sm"
        leftIcon={<LogIn className="h-4 w-4" />}
        onClick={() => navigate({ name: 'login' })}
      >
        Sign In
      </Button>
    );
  }

  const initials = (user.name || user.email).slice(0, 2).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 px-2">
          <Avatar src={user.image ?? undefined} alt={user.name} fallback={initials} size="sm" />
          <Text size="sm" className="max-w-32 truncate">
            {user.name}
          </Text>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <Text size="sm" weight="medium">{user.name}</Text>
          <Text size="xs" className="text-text-secondary">{user.email}</Text>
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