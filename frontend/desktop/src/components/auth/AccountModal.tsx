import { useState } from 'react';
import {
  Avatar, Badge, Box, Button, Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, Flex, Separator, Stack, Text, useToast,
} from '@mp/dying';
import { Download, LogIn, LogOut, MailCheck, Sparkles, User } from 'lucide-react';
import { API_BASE_URL, authClient, getAuthToken } from '../../lib/authClient';
import { useAuthStore } from '../../stores/auth';
import { useNavStore } from '../../stores/nav';

export interface AccountModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AccountModal({ open, onOpenChange }: AccountModalProps) {
  const { toast } = useToast();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavStore((s) => s.navigate);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const displayName = user?.name || user?.email || 'GaneGan';
  const initial = displayName[0].toUpperCase();

  const handleLogout = async () => {
    await logout();
    onOpenChange(false);
  };

  const handleResendVerification = async () => {
    if (!user?.email) return;
    setSendingVerify(true);
    try {
      const res = await authClient.sendVerificationEmail({
        email: user.email,
        callbackURL: API_BASE_URL,
      });
      if (res?.error) {
        toast({ title: 'Verification failed', description: res.error.message, variant: 'error' });
      } else {
        toast({ title: 'Verification email sent', description: `Check ${user.email}`, variant: 'success' });
      }
    } catch (err) {
      toast({
        title: 'Verification failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSendingVerify(false);
    }
  };

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/api/account/export`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ganegan-export.json';
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: 'Data exported', description: 'Saved ganegan-export.json', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Export failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md select-none">
        <DialogHeader>
          <Flex align="center" gap="3">
            <Avatar src={user?.image ?? undefined} alt={displayName} fallback={initial} size="md" />
            <Stack gap="1">
              <DialogTitle className="text-lg font-bold text-text-primary">
                {isAuthenticated ? user?.name : 'Account Profile'}
              </DialogTitle>
              <DialogDescription className="text-xs text-text-secondary">
                {isAuthenticated
                  ? user?.email
                  : 'Sign in or create an account to sync your playlists & likes'}
              </DialogDescription>
            </Stack>
          </Flex>
        </DialogHeader>

        {isAuthenticated && user ? (
          <Stack gap="4" className="py-2">
            <Flex
              justify="between"
              align="center"
              className="p-3 rounded-xl bg-surface-active border border-border-subtle"
            >
              <Flex align="center" gap="2">
                <Sparkles size={16} className="text-accent" />
                <Stack gap="1">
                  <Text size="xs" weight="semibold">GaneGan Unlimited</Text>
                  <Text size="xs" color="tertiary">Ad-free InnerTube streaming &amp; cloud sync</Text>
                </Stack>
              </Flex>
              <Badge variant="glass" size="sm">Active</Badge>
            </Flex>

            <Box className="p-3 rounded-xl bg-surface border border-border-subtle">
              <Stack gap="2">
                <Flex justify="between" align="center">
                  <Text size="xs" color="secondary">Account Name</Text>
                  <Text size="xs" weight="medium">{user.name}</Text>
                </Flex>
                <Separator />
                <Flex justify="between" align="center">
                  <Text size="xs" color="secondary">Email Address</Text>
                  <Flex align="center" gap="2">
                    <Text size="xs" weight="medium">{user.email}</Text>
                    <Badge variant={user.emailVerified ? 'success' : 'warning'} size="sm">
                      {user.emailVerified ? 'Verified' : 'Unverified'}
                    </Badge>
                  </Flex>
                </Flex>
                {!user.emailVerified && (
                  <Flex justify="end">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      isLoading={sendingVerify}
                      leftIcon={<MailCheck size={12} />}
                      onClick={() => void handleResendVerification()}
                    >
                      Resend Verification Email
                    </Button>
                  </Flex>
                )}
              </Stack>
            </Box>

            <Box className="p-3 rounded-xl bg-surface border border-border-subtle">
              <Flex gap="2" justify="between" align="center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={isExporting}
                  leftIcon={<Download size={14} />}
                  onClick={() => void handleExportData()}
                >
                  Export Data
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<User size={14} />}
                  onClick={() => {
                    onOpenChange(false);
                    navigate({ name: 'profile' });
                  }}
                >
                  Profile
                </Button>
              </Flex>
            </Box>

            <DialogFooter className="pt-2 sm:justify-between items-center">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<LogOut size={14} />}
                onClick={() => void handleLogout()}
              >
                Sign Out
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </Stack>
        ) : (
          <DialogFooter className="pt-4 sm:justify-between items-center">
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<LogIn size={14} />}
              onClick={() => {
                onOpenChange(false);
                navigate({ name: 'login' });
              }}
            >
              Sign In
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
