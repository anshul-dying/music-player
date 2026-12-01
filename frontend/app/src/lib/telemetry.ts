import type { LogContext, LogLevel } from '@mp/observability';
import {
  createBrowserLogger,
  createErrorReporter,
  registerBrowserGlobalHooks,
  type BrowserLogger,
  type ErrorReporter,
} from '@mp/observability/browser';
import { setPlayerLogger } from '@mp/player-core';

export interface InitBrowserTelemetryOptions {
  endpoint?: string;
  source?: string;
  release?: string;
}

let loggerInstance: BrowserLogger | null = null;
let reporterInstance: ErrorReporter | null = null;
let unregisterHooks: (() => void) | null = null;

/** Returns the singleton structured browser logger for `@mp/web`. */
export function getWebLogger(): BrowserLogger {
  if (!loggerInstance) {
    loggerInstance = createBrowserLogger({
      source: 'web',
      level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
    });
  }
  return loggerInstance;
}

/** Initializes browser logger, error reporter, and global window error hooks. */
export function initBrowserTelemetry(options: InitBrowserTelemetryOptions = {}): () => void {
  const source = options.source ?? 'web';
  const logger = getWebLogger();

  if (!reporterInstance) {
    reporterInstance = createErrorReporter({
      endpoint: options.endpoint ?? '/api/telemetry/errors',
      source,
      release: options.release,
      getBreadcrumbs: () => logger.getBreadcrumbs(),
    });
  }

  setPlayerLogger(logger.child({ module: 'player-core' }));

  if (!unregisterHooks) {
    unregisterHooks = registerBrowserGlobalHooks({
      logger,
      reporter: reporterInstance,
    });
  }

  return () => {
    unregisterHooks?.();
    unregisterHooks = null;
  };
}

/** Captures an unexpected client error into the batched telemetry reporter. */
export function reportClientError(err: unknown, context?: LogContext): void {
  const logger = getWebLogger();
  logger.error({ err, ...context }, err instanceof Error ? err.message : 'Client error');
  reporterInstance?.captureException(err, context);
}

/** Captures a structured client message into the batched telemetry reporter. */
export function reportClientMessage(
  message: string,
  level: LogLevel = 'info',
  context?: LogContext,
): void {
  reporterInstance?.captureMessage(message, level, context);
}
