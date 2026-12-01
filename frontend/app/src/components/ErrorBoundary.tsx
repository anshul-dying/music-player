'use client';

import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Container,
  Stack,
} from '@mp/dying';
import { getWebLogger, reportClientError } from '../lib/telemetry';

export interface ErrorFallbackCardProps {
  title?: string;
  description?: string;
  error?: Error | null;
  onRetry?: () => void;
  onGoHome?: () => void;
}

/** Shared `@mp/dying`-compliant error fallback UI used by ErrorBoundary and Next.js error routes. */
export function ErrorFallbackCard({
  title = 'Something went wrong',
  description = 'An unexpected error occurred while rendering this view.',
  error,
  onRetry,
  onGoHome,
}: ErrorFallbackCardProps) {
  return (
    <Container size="sm" className="py-16 px-4">
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Stack gap="4">
            <Alert
              variant="error"
              title="Error Details"
              icon={<AlertTriangle size={18} aria-hidden="true" />}
            >
              {error?.message || 'Unexpected application error'}
            </Alert>
          </Stack>
        </CardContent>
        <CardFooter>
          <Stack direction="row" gap="3">
            {onRetry && (
              <Button variant="primary" onClick={onRetry}>
                <RotateCcw size={16} aria-hidden="true" />
                Try Again
              </Button>
            )}
            {onGoHome && (
              <Button variant="secondary" onClick={onGoHome}>
                <Home size={16} aria-hidden="true" />
                Back to Home
              </Button>
            )}
          </Stack>
        </CardFooter>
      </Card>
    </Container>
  );
}

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  title?: string;
  description?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** React ErrorBoundary that logs and reports render errors via `@mp/observability`. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    getWebLogger().error(
      { err: error, componentStack: errorInfo.componentStack },
      'React ErrorBoundary caught render error',
    );
    reportClientError(error, {
      source: 'error-boundary',
      componentStack: errorInfo.componentStack ?? undefined,
    });
  }

  private handleReset = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <ErrorFallbackCard
          title={this.props.title}
          description={this.props.description}
          error={this.state.error}
          onRetry={this.handleReset}
        />
      );
    }
    return this.props.children;
  }
}
