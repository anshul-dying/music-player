import type { Logger } from "../types.js";

export interface RegisterProcessHooksOptions {
  logger: Logger;
  onShutdown?: (signal: string) => Promise<void> | void;
  exitOnUncaught?: boolean;
  shutdownTimeoutMs?: number;
}

/**
 * Registers global Node.js process error and signal handlers.
 * Returns an `unregister()` callback to detach listeners cleanly.
 */
export function registerProcessHooks(options: RegisterProcessHooksOptions): () => void {
  const {
    logger,
    onShutdown,
    exitOnUncaught = true,
    shutdownTimeoutMs = 5000,
  } = options;

  let shuttingDown = false;

  const handleSignal = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "received shutdown signal");

    const timer = setTimeout(() => {
      logger.error({ signal, shutdownTimeoutMs }, "shutdown timed out, forcing exit");
      process.exit(1);
    }, shutdownTimeoutMs);
    timer.unref();

    try {
      await onShutdown?.(signal);
      clearTimeout(timer);
      process.exit(0);
    } catch (err) {
      clearTimeout(timer);
      logger.error({ err, signal }, "error during graceful shutdown");
      process.exit(1);
    }
  };

  const onUncaughtException = (err: Error) => {
    logger.fatal({ err }, "uncaughtException");
    if (exitOnUncaught) {
      process.exit(1);
    }
  };

  const onUnhandledRejection = (reason: unknown) => {
    logger.error({ err: reason }, "unhandledRejection");
  };

  const onSigTerm = () => {
    void handleSignal("SIGTERM");
  };

  const onSigInt = () => {
    void handleSignal("SIGINT");
  };

  process.on("uncaughtException", onUncaughtException);
  process.on("unhandledRejection", onUnhandledRejection);
  process.on("SIGTERM", onSigTerm);
  process.on("SIGINT", onSigInt);

  return () => {
    process.off("uncaughtException", onUncaughtException);
    process.off("unhandledRejection", onUnhandledRejection);
    process.off("SIGTERM", onSigTerm);
    process.off("SIGINT", onSigInt);
  };
}
