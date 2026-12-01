import pino, { type DestinationStream, type Logger as PinoLogger, type LoggerOptions } from "pino";
import { redact } from "../redact.js";
import type { LogContext, LogLevel, LogMethod, LogSink, Logger } from "../types.js";
import { getContext } from "./context.js";
import { createSinkDispatcher } from "./sink.js";

const DEFAULT_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "headers.authorization",
  "headers.cookie",
  "*.password",
  "*.passwd",
  "*.token",
  "*.accessToken",
  "*.access_token",
  "*.refreshToken",
  "*.refresh_token",
  "*.secret",
  "*.apiKey",
  "*.api_key",
];

export interface CreateNodeLoggerOptions {
  name?: string;
  level?: LogLevel;
  pretty?: boolean;
  redactPaths?: string[];
  base?: Record<string, unknown>;
  sinks?: LogSink[];
  destination?: DestinationStream;
}

function isPrettyDefault(): boolean {
  const env = process.env.NODE_ENV;
  return env !== "production" && env !== "test";
}

/** Creates a configured Pino logger instance with ALS context mixin and secret redaction. */
export function createPinoLogger(options: CreateNodeLoggerOptions = {}): PinoLogger {
  const pretty = options.pretty ?? isPrettyDefault();
  const level = options.level ?? (process.env.LOG_LEVEL as LogLevel | undefined) ?? "info";

  const pinoOptions: LoggerOptions = {
    name: options.name,
    level,
    base: options.base,
    redact: {
      paths: [...DEFAULT_REDACT_PATHS, ...(options.redactPaths ?? [])],
      censor: "[REDACTED]",
    },
    mixin() {
      const ctx = getContext();
      return ctx ? redact(ctx) : {};
    },
  };

  if (pretty && !options.destination) {
    pinoOptions.transport = {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname",
      },
    };
  }

  return options.destination ? pino(pinoOptions, options.destination) : pino(pinoOptions);
}

function wrapPino(instance: PinoLogger, sinks?: LogSink[]): Logger {
  const dispatcher = sinks && sinks.length > 0 ? createSinkDispatcher(sinks) : undefined;

  const makeMethod = (level: LogLevel): LogMethod => {
    return (first: string | Record<string, unknown>, second?: unknown, ...rest: unknown[]) => {
      if (typeof first === "string") {
        (instance[level] as (msg: string, ...args: unknown[]) => void)(first, ...(second !== undefined ? [second, ...rest] : rest));
        dispatcher?.dispatchLog({
          level,
          time: new Date().toISOString(),
          msg: first,
          context: getContext(),
        });
        return;
      }

      const scrubbed = redact(first);
      const msg = typeof second === "string" ? second : "";
      (instance[level] as (obj: Record<string, unknown>, msg?: string, ...args: unknown[]) => void)(
        scrubbed,
        typeof second === "string" ? second : undefined,
        ...rest,
      );
      dispatcher?.dispatchLog({
        level,
        time: new Date().toISOString(),
        msg,
        context: getContext(),
        ...scrubbed,
      });
    };
  };

  return {
    get level() {
      return instance.level as LogLevel;
    },
    trace: makeMethod("trace"),
    debug: makeMethod("debug"),
    info: makeMethod("info"),
    warn: makeMethod("warn"),
    error: makeMethod("error"),
    fatal: makeMethod("fatal"),
    child(bindings: LogContext): Logger {
      return wrapPino(instance.child(redact(bindings)), sinks);
    },
  };
}

/** Creates an application `Logger` backed by Pino, AsyncLocalStorage context, and optional sinks. */
export function createNodeLogger(options: CreateNodeLoggerOptions = {}): Logger {
  return wrapPino(createPinoLogger(options), options.sinks);
}
