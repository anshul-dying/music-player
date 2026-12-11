import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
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

export interface ErrorFallbackCardProps {
  title?: string;
  description?: string;
  error?: Error | null;
  onRetry?: () => void;
  onGoHome?: () => void;
}

/** Shared `@mp/dying`-compliant error fallback UI used by ErrorBoundary. */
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
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** React ErrorBoundary that catches render errors and displays an `@mp/dying` fallback card. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Caught render error:', error, errorInfo.componentStack);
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
          onGoHome={this.props.onGoHome}
        />
      );
    }
    return this.props.children;
  }
}
