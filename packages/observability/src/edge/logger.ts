import { serializeError } from "../envelope.js";
import { redact } from "../redact.js";
import {
  LOG_LEVEL_WEIGHT,
  type LogContext,
  type LogLevel,
  type LogMethod,
  type Logger,
} from "../types.js";

export const REQUEST_ID_HEADER = "x-request-id";
const MAX_REQUEST_ID_LENGTH = 128;

export interface EdgeLoggerOptions {
  level?: LogLevel;
  requestId?: string;
  service?: string;
  bindings?: LogContext;
}

/** Extracts a sanitized `x-request-id` from an incoming Request or generates a UUID. */
export function getOrCreateRequestId(request: Request): string {
  const incoming = request.headers.get(REQUEST_ID_HEADER)?.trim();
  if (incoming && incoming.length > 0 && incoming.length <= MAX_REQUEST_ID_LENGTH) {
    return incoming;
  }
  return crypto.randomUUID();
}

function emitEdgeJson(level: LogLevel, record: Record<string, unknown>): void {
  const line = JSON.stringify(redact(record));
  if (level === "error" || level === "fatal") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

/** Creates a lightweight structured JSON logger for Cloudflare Workers / Edge runtimes. */
export function createEdgeLogger(options: EdgeLoggerOptions = {}): Logger {
  const minLevel = options.level ?? "info";
  const minWeight = LOG_LEVEL_WEIGHT[minLevel];
  const baseBindings: LogContext = {
    ...(options.service ? { service: options.service } : {}),
    ...(options.requestId ? { requestId: options.requestId } : {}),
    ...options.bindings,
  };

  const makeLogger = (bindings: LogContext): Logger => {
    const logAt = (level: LogLevel): LogMethod => {
      return (first: string | Record<string, unknown>, second?: unknown) => {
        if (LOG_LEVEL_WEIGHT[level] < minWeight) return;
        const isMsgOnly = typeof first === "string";
        const msg = isMsgOnly ? first : typeof second === "string" ? second : "";
        const fields = isMsgOnly ? undefined : first;
        emitEdgeJson(level, {
          level,
          time: new Date().toISOString(),
          ...bindings,
          ...fields,
          msg,
        });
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
      child(extra: LogContext): Logger {
        return makeLogger({ ...bindings, ...redact(extra) });
      },
    };
  };

  return makeLogger(baseBindings);
}

export interface EdgeErrorResponseOptions {
  requestId?: string;
  headers?: HeadersInit;
}

/** Builds a JSON `Response` from any thrown error, echoing `x-request-id` when provided. */
export function buildEdgeErrorResponse(
  err: unknown,
  options: EdgeErrorResponseOptions = {},
): Response {
  const envelope = serializeError(err, { requestId: options.requestId });
  const headers = new Headers(options.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  if (options.requestId) {
    headers.set(REQUEST_ID_HEADER, options.requestId);
  }
  return new Response(JSON.stringify(envelope), {
    status: envelope.statusCode,
    headers,
  });
}
