'use client';

import React, { useEffect } from 'react';
import { ThemeProvider } from '@mp/dying';
import { ErrorFallbackCard } from '../components/ErrorBoundary';
import { reportClientError } from '../lib/telemetry';
import './globals.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error, {
      route: 'app/global-error',
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang="en" className="dark" data-theme="dark">
      <body className="min-h-dvh bg-canvas text-text-primary antialiased">
        <ThemeProvider defaultTheme="oled" enableSystem>
          <ErrorFallbackCard
            title="Application Error"
            description="A critical error prevented the application from rendering."
            error={error}
            onRetry={reset}
            onGoHome={() => {
              if (typeof window !== 'undefined') {
                window.location.assign('/');
              }
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
