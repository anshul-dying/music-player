import { useState, type FormEvent } from 'react';
import { Alert, Button, Form, FormField, Input, Stack, Text } from '@mp/dying';
import { ArrowLeft, Mail } from 'lucide-react';
import { useAuthStore } from '../../stores/auth';

export interface AuthForgotViewProps {
  initialEmail: string;
  onBack: () => void;
}

export function AuthForgotView({ initialEmail, onBack }: AuthForgotViewProps) {
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset);
  const [email, setEmail] = useState(initialEmail);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await requestPasswordReset(email.trim());
      if (!res.success) {
        setError(res.error || 'Unable to send reset link.');
      } else {
        setSent(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Stack gap="4">
      {error && (
        <Alert variant="error" title="Request Failed" onClose={() => setError(null)} className="text-xs py-2.5">
          {error}
        </Alert>
      )}

      {sent ? (
        <Alert variant="success" title="Check your inbox" className="text-xs py-2.5">
          If an account exists for {email}, a reset link has been sent.
        </Alert>
      ) : (
        <Form onSubmit={handleSubmit}>
          <Stack gap="4">
            <FormField label="Email Address" id="desktop-forgot-email" required>
              <Input
                id="desktop-forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                leftIcon={<Mail size={15} />}
                required
              />
            </FormField>
            <Button type="submit" variant="primary" fullWidth isLoading={isLoading}>
              Send Reset Link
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
