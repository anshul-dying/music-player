import type { ReactNode } from 'react';
import { Alert, Flex, Spinner } from '@mp/dying';

export interface QueryStateProps<T> {
  data: T | undefined;
  isLoading: boolean;
  error: unknown;
  children: (data: T) => ReactNode;
}

/** Shows a spinner while loading and an alert on failure, so views only render data. */
export function QueryState<T>({ data, isLoading, error, children }: QueryStateProps<T>) {
  if (isLoading) {
    return (
      <Flex justify="center" className="py-24">
        <Spinner size="lg" label="Loading" />
      </Flex>
    );
  }
  if (error || data === undefined) {
    const message = error instanceof Error ? error.message : 'Nothing came back from YouTube Music.';
    return (
      <Alert variant="error" title="Couldn't load this page">
        {message}
      </Alert>
    );
  }
  return <>{children(data)}</>;
}
