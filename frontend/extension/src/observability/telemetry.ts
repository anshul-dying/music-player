import {
  createBrowserLogger,
  createErrorReporter,
  registerBrowserGlobalHooks,
  type BrowserLogger,
  type ErrorReporter,
} from "@mp/observability/browser";

export const extensionLogger: BrowserLogger = createBrowserLogger({
  source: "extension",
});

export interface ExtensionTelemetry {
  logger: BrowserLogger;
  reporter: ErrorReporter;
  unregister: () => void;
}

export interface InitExtensionTelemetryOptions {
  endpoint?: string;
}

/**
 * Initializes structured browser logging, batched error reporting, and global
 * error/unhandledrejection hooks for an extension entrypoint.
 */
export function initExtensionTelemetry(
  context: "background" | "content",
  options: InitExtensionTelemetryOptions = {},
): ExtensionTelemetry {
  const logger = createBrowserLogger({
    source: "extension",
    bindings: { context },
  });
  const reporter = createErrorReporter({
    source: "extension",
    endpoint: options.endpoint,
    getBreadcrumbs: () => logger.getBreadcrumbs(),
  });

  const target =
    typeof window !== "undefined"
      ? window
      : typeof globalThis !== "undefined" && typeof globalThis.addEventListener === "function"
        ? (globalThis as unknown as Pick<Window, "addEventListener" | "removeEventListener">)
        : undefined;

  const unregister = registerBrowserGlobalHooks({
    logger,
    reporter,
    target,
  });

  return { logger, reporter, unregister };
}
