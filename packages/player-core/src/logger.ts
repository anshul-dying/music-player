import type { Logger } from '@mp/observability';
import { createBrowserLogger } from '@mp/observability/browser';

let activeLogger: Logger = createBrowserLogger({
  source: 'player-core',
  level: 'warn',
});

/** Overrides the logger used internally by `@mp/player-core`. */
export function setPlayerLogger(logger: Logger): void {
  activeLogger = logger;
}

/** Returns the active structured logger for `@mp/player-core`. */
export function getPlayerLogger(): Logger {
  return activeLogger;
}
