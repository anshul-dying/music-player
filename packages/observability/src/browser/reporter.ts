import { redact, redactUrl } from "../redact.js";
import type {
  Breadcrumb,
  LogContext,
  LogLevel,
  TelemetryErrorEvent,
  TelemetryErrorPayload,
} from "../types.js";

export interface ErrorReporterOptions {
  endpoint?: string;
  source?: string;
  release?: string;
  maxBatchSize?: number;
  flushIntervalMs?: number;
  maxEventsPerMinute?: number;
  dedupeWindowMs?: number;
  getBreadcrumbs?: () => Breadcrumb[];
  fetchImpl?: typeof fetch;
}

export interface ErrorReporter {
  captureException(err: unknown, context?: LogContext): void;
  captureMessage(message: string, level?: LogLevel, context?: LogContext): void;
  flush(): Promise<void>;
  destroy(): void;
}

function normalizeError(err: unknown): { name?: string; message: string; code?: string; stack?: string } {
  if (err instanceof Error) {
    const rawCode = (err as { code?: unknown }).code;
    return {
      name: err.name,
      message: err.message,
      code: typeof rawCode === "string" ? rawCode : undefined,
      stack: err.stack,
    };
  }
  return { message: typeof err === "string" ? err : String(err) };
}

/** Creates a batched, deduplicated, rate-guarded client error reporter. */
export function createErrorReporter(options: ErrorReporterOptions = {}): ErrorReporter {
  const endpoint = options.endpoint ?? "/api/telemetry/errors";
  const maxBatchSize = Math.max(1, options.maxBatchSize ?? 10);
  const flushIntervalMs = Math.max(250, options.flushIntervalMs ?? 3000);
  const maxEventsPerMinute = Math.max(1, options.maxEventsPerMinute ?? 20);
  const dedupeWindowMs = Math.max(0, options.dedupeWindowMs ?? 5000);
  const fetchFn = options.fetchImpl ?? (typeof fetch === "function" ? fetch.bind(globalThis) : undefined);

  const queue: TelemetryErrorEvent[] = [];
  const recentSignatures = new Map<string, number>();
  const sentTimestamps: number[] = [];
  let timer: ReturnType<typeof setInterval> | undefined;
  let destroyed = false;

  const isRateLimited = (now: number): boolean => {
    const cutoff = now - 60_000;
    while (sentTimestamps.length > 0 && sentTimestamps[0] < cutoff) {
      sentTimestamps.shift();
    }
    return sentTimestamps.length >= maxEventsPerMinute;
  };

  const isDuplicate = (signature: string, now: number): boolean => {
    const lastSeen = recentSignatures.get(signature);
    if (lastSeen !== undefined && now - lastSeen < dedupeWindowMs) {
      return true;
    }
    recentSignatures.set(signature, now);
    if (recentSignatures.size > 100) {
      for (const [key, ts] of recentSignatures) {
        if (now - ts >= dedupeWindowMs) recentSignatures.delete(key);
      }
    }
    return false;
  };

  const enqueue = (event: TelemetryErrorEvent) => {
    if (destroyed) return;
    const now = Date.now();
    const signature = `${event.name ?? ""}:${event.code ?? ""}:${event.message}`;
    if (isDuplicate(signature, now) || isRateLimited(now)) return;

    sentTimestamps.push(now);
    queue.push(redact(event));
    if (queue.length >= maxBatchSize) {
      void flush();
    }
  };

  const sendBatch = async (events: TelemetryErrorEvent[], useBeacon = false) => {
    if (events.length === 0) return;
    const payload: TelemetryErrorPayload = { events };
    const body = JSON.stringify(payload);

    if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(endpoint, blob)) return;
    }

    if (!fetchFn) return;
    try {
      await fetchFn(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      });
    } catch {
      // Never throw from telemetry transport
    }
  };

  const flush = async (useBeacon = false) => {
    if (queue.length === 0) return;
    const batch = queue.splice(0, maxBatchSize);
    await sendBatch(batch, useBeacon);
  };

  if (typeof setInterval === "function") {
    timer = setInterval(() => {
      void flush(false);
    }, flushIntervalMs);
  }

  const onVisibilityChange = () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      void flush(true);
    }
  };
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  return {
    captureException(err: unknown, context?: LogContext) {
      const normalized = normalizeError(err);
      const rawUrl = typeof window !== "undefined" && window.location ? window.location.href : undefined;
      enqueue({
        ...normalized,
        level: "error",
        source: context?.source ?? options.source,
        release: options.release,
        requestId: context?.requestId,
        route: context?.route,
        url: rawUrl ? redactUrl(rawUrl) : undefined,
        breadcrumbs: options.getBreadcrumbs?.(),
        metadata: context,
        timestamp: new Date().toISOString(),
      });
    },
    captureMessage(message: string, level: LogLevel = "info", context?: LogContext) {
      enqueue({
        message,
        level,
        source: context?.source ?? options.source,
        release: options.release,
        requestId: context?.requestId,
        route: context?.route,
        breadcrumbs: options.getBreadcrumbs?.(),
        metadata: context,
        timestamp: new Date().toISOString(),
      });
    },
    flush: () => flush(false),
    destroy() {
      destroyed = true;
      if (timer !== undefined) clearInterval(timer);
      if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      queue.length = 0;
    },
  };
}
