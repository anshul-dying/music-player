import type { BrowserLogger } from "./logger.js";
import type { ErrorReporter } from "./reporter.js";

export interface RegisterBrowserHooksOptions {
  logger: BrowserLogger;
  reporter?: ErrorReporter;
  target?: Pick<Window, "addEventListener" | "removeEventListener">;
}

/**
 * Attaches global `error` and `unhandledrejection` listeners in browser environments.
 * Returns an `unregister()` callback to detach listeners.
 */
export function registerBrowserGlobalHooks(options: RegisterBrowserHooksOptions): () => void {
  const target =
    options.target ?? (typeof window !== "undefined" ? window : undefined);
  if (!target || typeof target.addEventListener !== "function") {
    return () => undefined;
  }

  const onError = (event: Event) => {
    const errorEvent = event as ErrorEvent;
    const err = errorEvent.error ?? new Error(errorEvent.message || "Uncaught window error");
    options.logger.error({ err, filename: errorEvent.filename, lineno: errorEvent.lineno }, "window.error");
    options.reporter?.captureException(err, {
      source: "window.error",
      filename: errorEvent.filename,
      lineno: errorEvent.lineno,
      colno: errorEvent.colno,
    });
  };

  const onUnhandledRejection = (event: Event) => {
    const rejectionEvent = event as PromiseRejectionEvent;
    options.logger.error({ err: rejectionEvent.reason }, "unhandledrejection");
    options.reporter?.captureException(rejectionEvent.reason, {
      source: "unhandledrejection",
    });
  };

  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onUnhandledRejection);

  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onUnhandledRejection);
  };
}
