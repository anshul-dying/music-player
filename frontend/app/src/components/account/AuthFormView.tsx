'use client';

import React, { useState } from 'react';
import {
  DialogFooter,
  Button,
  Input,
  Form,
  FormField,
  Badge,
  Alert,
  Stack,
  Flex,
  Box,
  Text,
  Separator,
} from '@mp/dying';
import { useAuthStore } from '../../stores/authStore';
import { createDemoCredentials } from '../../stores/demoCredentials';
import {
  User,
  Check,
  Sparkles,
  Mail,
  Lock,
  LogIn,
  UserPlus,
} from 'lucide-react';

export interface AuthFormViewProps {
  onSuccess: () => void;
  onClose: () => void;
}

export function AuthFormView({ onSuccess, onClose }: AuthFormViewProps) {
  const { login, register } = useAuthStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsLoading(true);

    if (mode === 'register') {
      const displayName = name.trim() || email.split('@')[0];
      const res = await register(displayName, email, password);
      setIsLoading(false);
      if (!res.success) {
        setErrorMessage(res.error || 'Failed to create account.');
      } else {
        setStatusMessage('Account created successfully!');
        setTimeout(() => {
          resetForm();
          onSuccess();
        }, 600);
      }
    } else {
      const res = await login(email, password);
      setIsLoading(false);
      if (!res.success) {
        setErrorMessage(res.error || 'Invalid email or password.');
      } else {
        setStatusMessage('Signed in successfully!');
        setTimeout(() => {
          resetForm();
          onSuccess();
        }, 600);
      }
    }
  };

  const handleDemoAccount = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    const demo = createDemoCredentials();
    const res = await register(demo.name, demo.email, demo.password);
    setIsLoading(false);
    if (res.success) {
      setStatusMessage('Demo account created and signed in!');
      setTimeout(() => {
        resetForm();
        onSuccess();
      }, 600);
    } else {
      setErrorMessage(res.error || 'Failed to create demo account.');
    }
  };

  return (
    <Form onSubmit={handleSubmit}>
      <Stack gap="4" className="py-4">
        <Flex
          justify="between"
          align="center"
          className="p-3 rounded-xl bg-surface-active border border-border-subtle"
        >
          <Flex align="center" gap="2">
            <Sparkles size={16} className="text-accent" />
            <Stack gap="1">
              <Text size="xs" weight="semibold">
                GaneGan Unlimited
              </Text>
              <Text size="xs" color="tertiary">
                Ad-free InnerTube streaming
              </Text>
            </Stack>
          </Flex>
          <Badge variant="glass" size="sm">
            Guest Mode
          </Badge>
        </Flex>

        {/* Segmented Mode Switcher */}
        <Box className="p-1 rounded-xl bg-surface-active/80 border border-border-subtle">
          <Flex gap="1">
            <Button
              type="button"
              variant={mode === 'login' ? 'primary' : 'ghost'}
              size="sm"
              fullWidth
              leftIcon={<LogIn size={14} />}
              onClick={() => {
                setMode('login');
                setErrorMessage(null);
                setStatusMessage(null);
              }}
              className={
                mode === 'login'
                  ? 'shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }
            >
              Sign In
            </Button>
            <Button
              type="button"
              variant={mode === 'register' ? 'primary' : 'ghost'}
              size="sm"
              fullWidth
              leftIcon={<UserPlus size={14} />}
              onClick={() => {
                setMode('register');
                setErrorMessage(null);
                setStatusMessage(null);
              }}
              className={
                mode === 'register'
                  ? 'shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }
            >
              Register
            </Button>
          </Flex>
        </Box>

        {/* Server Error Alert */}
        {errorMessage && (
          <Alert
            variant="error"
            title="Authentication Failed"
            onClose={() => setErrorMessage(null)}
            className="text-xs py-2"
          >
            {errorMessage}
          </Alert>
        )}

        {/* Success Alert */}
        {statusMessage && (
          <Alert
            variant="success"
            icon={<Check size={15} />}
            className="text-xs py-2"
          >
            {statusMessage}
          </Alert>
        )}

        {mode === 'register' && (
          <FormField label="Your Name" id="account-name" required>
            <Input
              id="account-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              leftIcon={<User size={15} />}
              required={mode === 'register'}
            />
          </FormField>
        )}

        <FormField label="Email Address" id="account-email" required>
          <Input
            id="account-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            leftIcon={<Mail size={15} />}
            required
          />
        </FormField>

        <FormField label="Password" id="account-password" required>
          <Input
            id="account-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            leftIcon={<Lock size={15} />}
            required
          />
        </FormField>
      </Stack>

      <Separator className="my-2" />

      <DialogFooter className="pt-2 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleDemoAccount}
          disabled={isLoading}
        >
          1-Click Demo
        </Button>

        <Flex gap="2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isLoading}
            leftIcon={isLoading ? undefined : <Check size={14} />}
          >
            {isLoading
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </Button>
        </Flex>
      </DialogFooter>
    </Form>
  );
}
