import { ERROR_STATUS_MAP, ErrorCode } from "./codes.js";

export interface ValidationIssue {
  path: string;
  message: string;
  code?: string;
}

export interface AppErrorOptions {
  code?: ErrorCode | string;
  statusCode?: number;
  isOperational?: boolean;
  details?: Record<string, unknown>;
  cause?: unknown;
}

/** Base application error carrying HTTP status, canonical code, and operational flag. */
export class AppError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly isOperational: boolean;
  readonly details?: Record<string, unknown>;

  constructor(message: string, options: AppErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    const code = options.code ?? ErrorCode.INTERNAL_ERROR;
    const mappedStatus = ERROR_STATUS_MAP[code as ErrorCode];
    this.code = code;
    this.statusCode = options.statusCode ?? mappedStatus ?? 500;
    this.isOperational = options.isOperational ?? this.statusCode < 500;
    this.details = options.details;
  }
}

export interface ValidationErrorOptions extends Omit<AppErrorOptions, "statusCode"> {
  issues?: ValidationIssue[];
}

export class ValidationError extends AppError {
  readonly issues?: ValidationIssue[];

  constructor(message = "Invalid request", options: ValidationErrorOptions = {}) {
    super(message, {
      ...options,
      code: options.code ?? ErrorCode.VALIDATION_ERROR,
      statusCode: 400,
      isOperational: options.isOperational ?? true,
    });
    this.issues = options.issues;
  }
}

export class AuthError extends AppError {
  constructor(
    message = "Unauthorized",
    options: Omit<AppErrorOptions, "statusCode"> & { statusCode?: 401 | 403 } = {},
  ) {
    const statusCode = options.statusCode ?? 401;
    super(message, {
      ...options,
      code:
        options.code ??
        (statusCode === 403 ? ErrorCode.FORBIDDEN : ErrorCode.UNAUTHORIZED),
      statusCode,
      isOperational: options.isOperational ?? true,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found", options: Omit<AppErrorOptions, "statusCode"> = {}) {
    super(message, {
      ...options,
      code: options.code ?? ErrorCode.NOT_FOUND,
      statusCode: 404,
      isOperational: options.isOperational ?? true,
    });
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict", options: Omit<AppErrorOptions, "statusCode"> = {}) {
    super(message, {
      ...options,
      code: options.code ?? ErrorCode.CONFLICT,
      statusCode: 409,
      isOperational: options.isOperational ?? true,
    });
  }
}

export class RateLimitError extends AppError {
  readonly retryAfterSec?: number;

  constructor(
    message = "Too many requests",
    options: Omit<AppErrorOptions, "statusCode"> & { retryAfterSec?: number } = {},
  ) {
    super(message, {
      ...options,
      code: options.code ?? ErrorCode.RATE_LIMITED,
      statusCode: 429,
      isOperational: options.isOperational ?? true,
    });
    this.retryAfterSec = options.retryAfterSec;
  }
}

export class UpstreamError extends AppError {
  constructor(
    message = "Upstream service error",
    options: Omit<AppErrorOptions, "statusCode"> & { statusCode?: 502 | 503 | 504 } = {},
  ) {
    const statusCode = options.statusCode ?? 502;
    const defaultCode =
      statusCode === 503
        ? ErrorCode.SERVICE_UNAVAILABLE
        : statusCode === 504
          ? ErrorCode.GATEWAY_TIMEOUT
          : ErrorCode.UPSTREAM_ERROR;
    super(message, {
      ...options,
      code: options.code ?? defaultCode,
      statusCode,
      isOperational: options.isOperational ?? true,
    });
  }
}

export class InternalError extends AppError {
  constructor(message = "Internal Server Error", options: Omit<AppErrorOptions, "statusCode"> = {}) {
    super(message, {
      ...options,
      code: options.code ?? ErrorCode.INTERNAL_ERROR,
      statusCode: 500,
      isOperational: options.isOperational ?? false,
    });
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
