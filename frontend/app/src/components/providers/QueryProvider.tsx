'use client';

import React, { useEffect, useState } from 'react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useToast } from '@mp/dying';
import { ApiRequestError } from '../../lib/apiClient';
import { initBrowserTelemetry, reportClientError } from '../../lib/telemetry';

function shouldReportQueryError(error: unknown): boolean {
  if (error instanceof ApiRequestError) {
    return error.statusCode >= 500;
  }
  if (error instanceof TypeError) {
    // Network failures in fetch surface as TypeError
    return true;
  }
  return true;
}

function formatQueryErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.statusCode >= 500) {
      return 'Server error. Please try again in a moment.';
    }
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'An unexpected network error occurred.';
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();

  useEffect(() => {
    return initBrowserTelemetry({
      endpoint: '/api/telemetry/errors',
      source: 'web',
    });
  }, []);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            if (shouldReportQueryError(error)) {
              reportClientError(error, {
                source: 'react-query',
                kind: 'query',
                requestId: error instanceof ApiRequestError ? error.requestId : undefined,
              });
            }
            toast({
              title: 'Request failed',
              description: formatQueryErrorMessage(error),
              variant: 'error',
            });
          },
        }),
        mutationCache: new MutationCache({
          onError: (error) => {
            if (shouldReportQueryError(error)) {
              reportClientError(error, {
                source: 'react-query',
                kind: 'mutation',
                requestId: error instanceof ApiRequestError ? error.requestId : undefined,
              });
            }
            toast({
              title: 'Action failed',
              description: formatQueryErrorMessage(error),
              variant: 'error',
            });
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000,
            gcTime: 30 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
