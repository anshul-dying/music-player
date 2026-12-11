import { useState, type FormEvent } from 'react';
import { Alert, Button, Form, FormField, Input, Stack, Text } from '@mp/dying';
import { ArrowLeft, Lock } from 'lucide-react';
import { useAuthStore } from '../../stores/auth';

export interface AuthResetViewProps {
  token: string;
  urlError?: string;
  onBack: () => void;
  onSuccess: () => void;
}

export function AuthResetView({ token, urlError, onBack, onSuccess }: AuthResetViewProps) {
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError === 'INVALID_TOKEN' ? 'This reset link is invalid or expired.' : null
  );
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Missing reset token. Please request a new reset link.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await resetPassword(password, token);
      if (!res.success) {
        setError(res.error || 'Failed to reset password.');
      } else {
        setDone(true);
        setTimeout(onSuccess, 1200);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Stack gap="5">
      <Stack gap="1">
        <Text size="xl" weight="bold">
          Reset Password
        </Text>
        <Text size="xs" color="secondary">
          Choose a new password for your GaneGan account.
        </Text>
      </Stack>

      {error && (
        <Alert variant="error" title="Reset Error" onClose={() => setError(null)} className="text-xs py-2.5">
          {error}
        </Alert>
      )}

      {done ? (
        <Alert variant="success" title="Password Updated" className="text-xs py-2.5">
          Your password has been reset. Redirecting to sign in...
        </Alert>
      ) : (
        <Form onSubmit={handleSubmit}>
          <Stack gap="4">
            <FormField label="New Password" id="desktop-new-password" required>
              <Input
                id="desktop-new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                leftIcon={<Lock size={15} />}
                required
              />
            </FormField>
            <FormField label="Confirm Password" id="desktop-confirm-password" required>
              <Input
                id="desktop-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat new password"
                leftIcon={<Lock size={15} />}
                required
              />
            </FormField>
            <Button type="submit" variant="primary" fullWidth isLoading={isLoading}>
              Update Password
            </Button>
          </Stack>
        </Form>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        leftIcon={<ArrowLeft size={14} />}
        onClick={onBack}
        className="text-text-secondary hover:text-text-primary"
      >
        <Text size="xs">Back to Sign In</Text>
      </Button>
    </Stack>
  );
}
