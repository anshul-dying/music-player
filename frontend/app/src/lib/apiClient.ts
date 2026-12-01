import { AppError, type ErrorEnvelope, type ValidationIssue } from '@mp/observability';

/** Error thrown by `apiFetch` / `parseApiError` when an API response is non-2xx. */
export class ApiRequestError extends AppError {
  readonly requestId?: string;
  readonly issues?: ValidationIssue[];

  constructor(
    message: string,
    options: {
      statusCode: number;
      code?: string;
      requestId?: string;
      issues?: ValidationIssue[];
      details?: Record<string, unknown>;
    },
  ) {
    super(message, {
      code: options.code,
      statusCode: options.statusCode,
      isOperational: options.statusCode < 500,
      details: options.details,
    });
    this.requestId = options.requestId;
    this.issues = options.issues;
  }
}

export function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return typeof record.statusCode === 'number' && typeof record.message === 'string';
}

/** Parses a failed `Response` into an `ApiRequestError` using the `ErrorEnvelope` contract. */
export async function parseApiError(
  res: Response,
  fallbackRequestId?: string,
): Promise<ApiRequestError> {
  const headerRequestId = res.headers.get('x-request-id') ?? fallbackRequestId;
  let body: unknown;
  try {
    body = await res.clone().json();
  } catch {
    body = undefined;
  }

  if (isErrorEnvelope(body)) {
    return new ApiRequestError(body.message, {
      statusCode: body.statusCode || res.status,
      code: body.code,
      requestId: body.requestId ?? headerRequestId,
      issues: body.issues,
      details: body.details,
    });
  }

  return new ApiRequestError(res.statusText || `Request failed (${res.status})`, {
    statusCode: res.status,
    requestId: headerRequestId,
  });
}

/** Fetch wrapper that attaches `x-request-id` and defaults `credentials: 'include'`. */
export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const requestId = headers.get('x-request-id') ?? generateRequestId();
  headers.set('x-request-id', requestId);

  return fetch(input, {
    ...init,
    credentials: init.credentials ?? 'include',
    headers,
  });
}

/** Calls `apiFetch` and throws `ApiRequestError` if the response is not `ok`. */
export async function apiFetchOrThrow(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  const requestId = headers.get('x-request-id') ?? generateRequestId();
  headers.set('x-request-id', requestId);

  const res = await fetch(input, {
    ...init,
    credentials: init.credentials ?? 'include',
    headers,
  });
  if (!res.ok) {
    throw await parseApiError(res, requestId);
  }
  return res;
}
