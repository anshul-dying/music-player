import { redact } from "../redact.js";
import {
  LOG_LEVEL_WEIGHT,
  type Breadcrumb,
  type LogContext,
  type LogLevel,
  type LogMethod,
  type Logger,
} from "../types.js";

export interface BrowserLoggerOptions {
  level?: LogLevel;
  source?: string;
  maxBreadcrumbs?: number;
  consoleOutput?: boolean;
  bindings?: LogContext;
}

export interface BrowserLogger extends Logger {
  addBreadcrumb(crumb: Omit<Breadcrumb, "timestamp"> & { timestamp?: string }): void;
  getBreadcrumbs(): Breadcrumb[];
  clearBreadcrumbs(): void;
}

function writeToConsole(level: LogLevel, payload: Record<string, unknown>, msg: string): void {
  const args = Object.keys(payload).length > 0 ? [msg, payload] : [msg];
  switch (level) {
    case "trace":
    case "debug":
      console.debug(...args);
      break;
    case "info":
      console.info(...args);
      break;
    case "warn":
      console.warn(...args);
      break;
    case "error":
    case "fatal":
      console.error(...args);
      break;
  }
}

/** Creates a structured browser logger with an in-memory ring buffer of breadcrumbs. */
export function createBrowserLogger(options: BrowserLoggerOptions = {}): BrowserLogger {
  const minLevel = options.level ?? "info";
  const minWeight = LOG_LEVEL_WEIGHT[minLevel];
  const maxBreadcrumbs = Math.max(1, options.maxBreadcrumbs ?? 30);
  const consoleOutput = options.consoleOutput ?? true;
  const breadcrumbs: Breadcrumb[] = [];
  const baseBindings: LogContext = {
    ...(options.source ? { source: options.source } : {}),
    ...options.bindings,
  };

  const pushBreadcrumb = (crumb: Omit<Breadcrumb, "timestamp"> & { timestamp?: string }) => {
    const entry: Breadcrumb = {
      timestamp: crumb.timestamp ?? new Date().toISOString(),
      category: crumb.category,
      message: crumb.message,
      level: crumb.level,
      data: crumb.data ? redact(crumb.data) : undefined,
    };
    breadcrumbs.push(entry);
    if (breadcrumbs.length > maxBreadcrumbs) {
      breadcrumbs.shift();
    }
  };

  const makeLogger = (bindings: LogContext): BrowserLogger => {
    const logAt = (level: LogLevel): LogMethod => {
      return (first: string | Record<string, unknown>, second?: unknown) => {
        const isMsgOnly = typeof first === "string";
        const msg = isMsgOnly ? first : typeof second === "string" ? second : "";
        const data = isMsgOnly ? undefined : redact(first);

        pushBreadcrumb({
          category: "log",
          level,
          message: msg || level,
          data,
        });

        if (LOG_LEVEL_WEIGHT[level] < minWeight || !consoleOutput) return;
        const payload = redact({ ...bindings, ...data });
        writeToConsole(level, payload, msg);
      };
    };

    return {
      level: minLevel,
      trace: logAt("trace"),
      debug: logAt("debug"),
      info: logAt("info"),
      warn: logAt("warn"),
      error: logAt("error"),
      fatal: logAt("fatal"),
      child(extra: LogContext): BrowserLogger {
        return makeLogger({ ...bindings, ...redact(extra) });
      },
      addBreadcrumb: pushBreadcrumb,
      getBreadcrumbs: () => [...breadcrumbs],
      clearBreadcrumbs: () => {
        breadcrumbs.length = 0;
      },
    };
  };

  return makeLogger(baseBindings);
}
