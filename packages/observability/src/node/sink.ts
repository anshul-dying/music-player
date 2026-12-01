import { redact } from "../redact.js";
import {
  LOG_LEVEL_WEIGHT,
  type ErrorSink,
  type LogContext,
  type LogLevel,
  type LogRecord,
  type LogSink,
} from "../types.js";

export interface WebhookSinkOptions {
  name?: string;
  url: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  minLevel?: LogLevel;
}

function serializeForSink(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return redact({
      name: err.name,
      message: err.message,
      stack: err.stack,
      code: (err as { code?: unknown }).code,
      statusCode: (err as { statusCode?: unknown }).statusCode,
    });
  }
  return { message: String(err) };
}

/** Creates a non-blocking HTTP webhook sink for logs and captured exceptions. */
export function createWebhookSink(options: WebhookSinkOptions): LogSink & ErrorSink {
  const timeoutMs = options.timeoutMs ?? 3000;
  const minWeight = LOG_LEVEL_WEIGHT[options.minLevel ?? "error"];
  const pending = new Set<Promise<void>>();

  const postPayload = (body: Record<string, unknown>): Promise<void> => {
    const task = fetch(options.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...options.headers,
      },
      body: JSON.stringify(redact(body)),
      signal: AbortSignal.timeout(timeoutMs),
    })
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        pending.delete(task);
      });
    pending.add(task);
    return task;
  };

  return {
    name: options.name ?? "webhook",
    send(record: LogRecord) {
      if (LOG_LEVEL_WEIGHT[record.level] < minWeight) return;
      return postPayload({ kind: "log", ...record });
    },
    captureException(err: unknown, context?: LogContext) {
      return postPayload({
        kind: "error",
        time: new Date().toISOString(),
        err: serializeForSink(err),
        context,
      });
    },
    async flush() {
      await Promise.allSettled([...pending]);
    },
  };
}

export interface SinkDispatcher {
  dispatchLog(record: LogRecord): void;
  dispatchError(err: unknown, context?: LogContext): void;
  flush(): Promise<void>;
}

/** Dispatches log records and exceptions to configured sinks without throwing. */
export function createSinkDispatcher(sinks: Array<LogSink | ErrorSink> = []): SinkDispatcher {
  return {
    dispatchLog(record: LogRecord) {
      for (const sink of sinks) {
        if ("send" in sink) {
          Promise.resolve(sink.send(record)).catch(() => undefined);
        }
      }
    },
    dispatchError(err: unknown, context?: LogContext) {
      for (const sink of sinks) {
        if ("captureException" in sink) {
          Promise.resolve(sink.captureException(err, context)).catch(() => undefined);
        }
      }
    },
    async flush() {
      await Promise.allSettled(
        sinks.map((sink) => (sink.flush ? sink.flush() : Promise.resolve())),
      );
    },
  };
}
