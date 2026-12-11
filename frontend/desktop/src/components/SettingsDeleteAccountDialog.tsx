import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Stack,
  Text,
  useToast,
} from '@mp/dying';
import { apiDelete } from '../lib/apiClient';
import { useAuthStore } from '../stores/auth';
import { useNavStore } from '../stores/nav';

export interface SettingsDeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDeleteAccountDialog({ open, onOpenChange }: SettingsDeleteAccountDialogProps) {
  const { toast } = useToast();
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavStore((s) => s.navigate);
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return;
    setIsDeleting(true);
    try {
      await apiDelete('/api/account');
      await logout();
      onOpenChange(false);
      setConfirmText('');
      toast({ title: 'Account deleted', variant: 'success' });
      navigate({ name: 'home' });
    } catch (err) {
      toast({ title: 'Could not delete account', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setConfirmText('');
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete Account</DialogTitle>
          <DialogDescription>
            This permanently deletes your GaneGan account, playlists, likes, and listening history.
          </DialogDescription>
        </DialogHeader>
        <Stack gap="3">
          <Alert variant="error" title="Irreversible action">
            <Text size="xs">Type DELETE below to confirm permanent account deletion.</Text>
          </Alert>
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Type DELETE"
            aria-label="Confirm DELETE"
          />
        </Stack>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="danger" disabled={confirmText !== 'DELETE'} isLoading={isDeleting} onClick={() => void handleDelete()}>
            Delete Permanently
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
