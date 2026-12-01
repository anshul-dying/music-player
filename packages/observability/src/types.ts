export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";

export const LOG_LEVEL_WEIGHT: Record<LogLevel, number> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
};

export interface LogContext {
  requestId?: string;
  userId?: string;
  jobId?: string;
  jobName?: string;
  route?: string;
  method?: string;
  path?: string;
  source?: string;
  [key: string]: unknown;
}

export interface LogMethod {
  (msg: string, ...args: unknown[]): void;
  (obj: Record<string, unknown>, msg?: string, ...args: unknown[]): void;
}

export interface Logger {
  readonly level: LogLevel;
  trace: LogMethod;
  debug: LogMethod;
  info: LogMethod;
  warn: LogMethod;
  error: LogMethod;
  fatal: LogMethod;
  child(bindings: LogContext): Logger;
}

export interface SerializedErrorData {
  name: string;
  message: string;
  code?: string;
  statusCode?: number;
  stack?: string;
}

export interface LogRecord {
  level: LogLevel;
  time: string;
  msg: string;
  context?: LogContext;
  err?: SerializedErrorData;
  [key: string]: unknown;
}

export interface LogSink {
  readonly name?: string;
  send(record: LogRecord): void | Promise<void>;
  flush?(): Promise<void>;
}

export interface ErrorSink {
  readonly name?: string;
  captureException(err: unknown, context?: LogContext): void | Promise<void>;
  flush?(): Promise<void>;
}

export interface Breadcrumb {
  timestamp: string;
  category: string;
  message: string;
  level?: LogLevel;
  data?: Record<string, unknown>;
}

export interface TelemetryErrorEvent {
  message: string;
  name?: string;
  code?: string;
  stack?: string;
  url?: string;
  route?: string;
  requestId?: string;
  source?: string;
  release?: string;
  level?: LogLevel;
  breadcrumbs?: Breadcrumb[];
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface TelemetryErrorPayload {
  events: TelemetryErrorEvent[];
}
