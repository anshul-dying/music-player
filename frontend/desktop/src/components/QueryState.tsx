import type { ReactNode } from 'react';
import { Alert, Button, Flex, Spinner, Stack } from '@mp/dying';
import { Home, RotateCcw } from 'lucide-react';

export interface QueryStateProps<T> {
  data: T | undefined;
  isLoading: boolean;
  error: unknown;
  loadingFallback?: ReactNode;
  onRetry?: () => void;
  onGoHome?: () => void;
  children: (data: T) => ReactNode;
}

/** Shows a skeleton/spinner while loading and an alert with recovery actions on failure. */
export function QueryState<T>({
  data,
  isLoading,
  error,
  loadingFallback,
  onRetry,
  onGoHome,
  children,
}: QueryStateProps<T>) {
  if (isLoading) {
    if (loadingFallback) return <>{loadingFallback}</>;
    return (
      <Flex justify="center" className="py-24">
        <Spinner size="lg" label="Loading" />
      </Flex>
    );
  }
  if (error || data === undefined) {
    const message = error instanceof Error ? error.message : 'Nothing came back from YouTube Music.';
    return (
      <Stack gap="4">
        <Alert variant="error" title="Couldn't load this page">
          {message}
        </Alert>
        {(onRetry || onGoHome) && (
          <Flex gap="3">
            {onRetry && (
              <Button variant="primary" size="sm" leftIcon={<RotateCcw size={14} />} onClick={onRetry}>
                Try Again
              </Button>
            )}
            {onGoHome && (
              <Button variant="secondary" size="sm" leftIcon={<Home size={14} />} onClick={onGoHome}>
                Back to Home
              </Button>
            )}
          </Flex>
        )}
      </Stack>
    );
  }
  return <>{children(data)}</>;
}
