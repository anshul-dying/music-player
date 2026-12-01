import { ErrorCode, HTTP_STATUS_TEXT, LEGACY_ERROR_CODES } from "./codes.js";
import { AppError, ValidationError, type ValidationIssue } from "./errors.js";
import { redact } from "./redact.js";

export interface ErrorEnvelope {
  statusCode: number;
  error: string;
  code: string;
  message: string;
  requestId?: string;
  issues?: ValidationIssue[];
  details?: Record<string, unknown>;
}

export interface SerializeErrorOptions {
  requestId?: string;
}

interface ErrorLike {
  statusCode?: unknown;
  code?: unknown;
  message?: unknown;
}

function resolveHttpErrorLabel(statusCode: number, code: string): string {
  if (LEGACY_ERROR_CODES.has(code)) return code;
  return HTTP_STATUS_TEXT[statusCode] ?? "Error";
}

function build5xxEnvelope(statusCode: number, code: string, requestId?: string): ErrorEnvelope {
  const normalized = statusCode >= 500 && statusCode < 600 ? statusCode : 500;
  const envelope: ErrorEnvelope = {
    statusCode: normalized,
    error: HTTP_STATUS_TEXT[normalized] ?? "Internal Server Error",
    code: code || ErrorCode.INTERNAL_ERROR,
    message: "Internal Server Error",
  };
  if (requestId) envelope.requestId = requestId;
  return envelope;
}

/**
 * Converts any thrown value into a safe HTTP error envelope.
 * 5xx and non-operational errors never leak internal messages, SQL text, or details.
 */
export function serializeError(err: unknown, options: SerializeErrorOptions = {}): ErrorEnvelope {
  const { requestId } = options;

  if (err instanceof AppError) {
    if (err.statusCode >= 500 || !err.isOperational) {
      return build5xxEnvelope(err.statusCode >= 500 ? err.statusCode : 500, err.code, requestId);
    }

    const envelope: ErrorEnvelope = {
      statusCode: err.statusCode,
      error: resolveHttpErrorLabel(err.statusCode, err.code),
      code: err.code,
      message: err.message,
    };
    if (requestId) envelope.requestId = requestId;
    if (err instanceof ValidationError && err.issues && err.issues.length > 0) {
      envelope.issues = err.issues;
    }
    if (err.details) {
      envelope.details = redact(err.details);
    }
    return envelope;
  }

  if (err instanceof Error) {
    const candidate = err as Error & ErrorLike;
    const rawStatus = typeof candidate.statusCode === "number" ? candidate.statusCode : 500;
    const rawCode = typeof candidate.code === "string" ? candidate.code : undefined;

    if (rawStatus >= 500 || rawStatus < 400) {
      return build5xxEnvelope(rawStatus >= 500 ? rawStatus : 500, rawCode ?? ErrorCode.INTERNAL_ERROR, requestId);
    }

    const code = rawCode ?? ErrorCode.BAD_REQUEST;
    const envelope: ErrorEnvelope = {
      statusCode: rawStatus,
      error: resolveHttpErrorLabel(rawStatus, code),
      code,
      message: err.message || (HTTP_STATUS_TEXT[rawStatus] ?? "Bad Request"),
    };
    if (requestId) envelope.requestId = requestId;
    return envelope;
  }

  return build5xxEnvelope(500, ErrorCode.INTERNAL_ERROR, requestId);
}
