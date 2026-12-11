import { useEffect, useState, type FormEvent } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CardFooter, Flex, Form, FormField,
  Grainient, Input, SegmentedControl, Separator, Stack, Text,
} from '@mp/dying';
import { ArrowLeft, Check, Globe, Lock, LogIn, Mail, Sparkles, User, UserPlus } from 'lucide-react';
import { AuthForgotView } from '../components/auth/AuthForgotView';
import { AuthHeroHeader } from '../components/auth/AuthHeroHeader';
import { AuthResetView } from '../components/auth/AuthResetView';
import { useAuthStore } from '../stores/auth';
import { useNavStore } from '../stores/nav';

type AuthMode = 'login' | 'register' | 'forgot';

export function LoginView() {
  const { login, register, loginWithGoogle } = useAuthStore.getState();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const route = useNavStore((s) => s.route);
  const { back, navigate } = useNavStore.getState();
  const canGoBack = useNavStore((s) => s.backStack.length > 0);
  const isResetRoute = route.name === 'reset-password';

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [oauthWarning, setOauthWarning] = useState<string | null>(null);

  const leaveLogin = () => (canGoBack ? back() : navigate({ name: 'home' }));

  useEffect(() => {
    if (isAuthenticated) {
      const timer = setTimeout(leaveLogin, 350);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated]);

  const clearMessages = () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setOauthWarning(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Please provide both email and password.');
      return;
    }
    clearMessages();
    setIsLoading(true);
    try {
      if (mode === 'register') {
        const displayName = name.trim() || email.split('@')[0];
        const res = await register(displayName, email.trim(), password);
        if (!res.success) return setErrorMessage(res.error || 'Failed to create account.');
        setStatusMessage('Account created successfully! Redirecting...');
      } else {
        const res = await login(email.trim(), password);
        if (!res.success) return setErrorMessage(res.error || 'Invalid email or password.');
        setStatusMessage('Signed in successfully! Redirecting...');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogle = async () => {
    clearMessages();
    setStatusMessage('Complete Google sign-in in your browser...');
    setIsLoading(true);
    try {
      const res = await loginWithGoogle();
      if (!res.success) {
        setStatusMessage(null);
        setOauthWarning(res.error || 'Google sign-in is unavailable or timed out.');
      }
    } catch {
      setStatusMessage(null);
      setOauthWarning('Google sign-in is not configured on this server.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateDemoAccount = async () => {
    clearMessages();
    setIsLoading(true);
    try {
      const bytes = globalThis.crypto.getRandomValues(new Uint8Array(18));
      const password = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 24);
      const res = await register('GaneGan Listener', `demo-${globalThis.crypto.randomUUID()}@ganegan.app`, password);
      if (!res.success) return setErrorMessage(res.error || 'Failed to create demo account.');
      setStatusMessage('Demo account ready! Redirecting...');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 overflow-hidden bg-canvas select-none">
      <Grainient
        colors={['#09090b', '#141416', '#2a1210', '#D6452B', '#FF6A4D']}
        angle={55} flow={0.8} silk={0.35} grainAmount={0.075} type="linear" bands={1}
        softness={1} scale={1} speed={1} grainSize={1.2} grainAnimated contrast={1.08}
        saturation={0.9} variation={0} interactive stir={1} clickSwirl intro lightMode={false}
        className="fixed inset-0 pointer-events-none"
      />

      <Box className="absolute top-6 left-6 sm:top-8 sm:left-8 z-20">
        <Button
          variant="glass"
          size="sm"
          leftIcon={<ArrowLeft size={15} />}
          onClick={isResetRoute ? () => navigate({ name: 'login' }) : leaveLogin}
        >
          {isResetRoute ? 'Back to Sign In' : 'Back to GaneGan'}
        </Button>
      </Box>

      <Card
        variant="glass"
        className="relative z-10 w-full max-w-[420px] p-6 sm:p-7 backdrop-blur-3xl shadow-2xl rounded-2xl border-border-subtle bg-surface/90"
      >
        <AuthHeroHeader mode={isResetRoute ? 'reset' : mode} />

        {isResetRoute ? (
          <CardContent>
            <AuthResetView
              token={route.token}
              urlError={route.error}
              onBack={() => navigate({ name: 'login' })}
              onSuccess={() => navigate({ name: 'login' })}
            />
          </CardContent>
        ) : mode === 'forgot' ? (
          <CardContent>
            <AuthForgotView initialEmail={email} onBack={() => setMode('login')} />
          </CardContent>
        ) : (
          <>
            <CardContent className="space-y-4">
              <SegmentedControl
                fullWidth
                value={mode}
                onValueChange={(next) => {
                  setMode(next);
                  clearMessages();
                }}
                options={[
                  { value: 'login', label: 'Sign In', icon: <LogIn size={14} /> },
                  { value: 'register', label: 'Create Account', icon: <UserPlus size={14} /> },
                ]}
              />

              {errorMessage && (
                <Alert variant="error" title="Authentication Failed" onClose={() => setErrorMessage(null)} className="text-xs py-2.5">
                  {errorMessage}
                </Alert>
              )}
              {oauthWarning && (
                <Alert variant="warning" title="Google OAuth Unavailable" onClose={() => setOauthWarning(null)} className="text-xs py-2.5">
                  <Stack gap="2">
                    <Text size="xs" color="secondary">{oauthWarning}</Text>
                    <Flex gap="2" wrap="wrap">
                      <Button type="button" variant="secondary" size="xs" leftIcon={<Sparkles size={13} />} onClick={handleCreateDemoAccount} disabled={isLoading}>
                        Create Demo Account (1-Click)
                      </Button>
                      <Button type="button" variant="ghost" size="xs" onClick={leaveLogin} disabled={isLoading}>
                        Continue as Guest
                      </Button>
                    </Flex>
                    <Text size="xs" color="tertiary">Demo accounts are temporary. Once you sign out you cannot sign back in.</Text>
                  </Stack>
                </Alert>
              )}
              {statusMessage && (
                <Alert variant="success" icon={<Check size={15} />} className="text-xs py-2.5">
                  {statusMessage}
                </Alert>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                fullWidth
                leftIcon={<Globe size={15} />}
                disabled={isLoading}
                onClick={handleGoogle}
              >
                Google
              </Button>

              <Flex align="center" gap="3">
                <Separator className="flex-1" />
                <Text variant="kicker" size="xs">OR EMAIL</Text>
                <Separator className="flex-1" />
              </Flex>

              <Form onSubmit={handleSubmit}>
                <Stack gap="3">
                  {mode === 'register' && (
                    <FormField label="Your Name" id="desktop-name-input" required>
                      <Input
                        id="desktop-name-input"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Alex"
                        leftIcon={<User size={15} />}
                        required
                      />
                    </FormField>
                  )}

                  <FormField label="Email Address" id="desktop-email-input" required>
                    <Input
                      id="desktop-email-input"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      leftIcon={<Mail size={15} />}
                      required
                    />
                  </FormField>

                  <FormField label="Password" id="desktop-password-input" required>
                    <Input
                      id="desktop-password-input"
                      type="password"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      leftIcon={<Lock size={15} />}
                      minLength={8}
                      required
                    />
                  </FormField>

                  {mode === 'login' && (
                    <Flex justify="end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => {
                          setMode('forgot');
                          clearMessages();
                        }}
                        className="text-text-secondary hover:text-text-primary h-auto p-0"
                      >
                        Forgot password?
                      </Button>
                    </Flex>
                  )}

                  <Button type="submit" variant="primary" size="md" fullWidth isLoading={isLoading} className="mt-1">
                    {isLoading
                      ? 'Processing...'
                      : mode === 'login'
                        ? 'Sign In with Email'
                        : 'Create GaneGan Account'}
                  </Button>
                </Stack>
              </Form>
            </CardContent>

            <CardFooter className="flex-col gap-1.5 pt-1 text-center">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={isLoading}
                onClick={leaveLogin}
                className="text-text-secondary hover:text-text-primary"
              >
                Continue as Guest (Instant Playback)
              </Button>
              <Text variant="secondary" size="xs">
                Protected by GaneGan clean InnerTube audio engine.
              </Text>
            </CardFooter>
          </>
        )}
      </Card>
    </Box>
  );
}
