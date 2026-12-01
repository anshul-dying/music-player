'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorFallbackCard } from '../components/ErrorBoundary';
import { reportClientError } from '../lib/telemetry';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    reportClientError(error, {
      route: 'app/error',
      digest: error.digest,
    });
  }, [error]);

  return (
    <ErrorFallbackCard
      title="Unable to load this page"
      description="Something unexpected happened while loading this route. You can retry or return home."
      error={error}
      onRetry={reset}
      onGoHome={() => router.push('/')}
    />
  );
}
