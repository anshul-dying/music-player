export const REDACTED = "[REDACTED]";

const SENSITIVE_KEY_PATTERNS = [
  "password",
  "passwd",
  "secret",
  "token",
  "apikey",
  "api_key",
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "credential",
  "private_key",
  "privatekey",
  "client_secret",
  "session_id",
  "sessionid",
  "ssn",
  "credit_card",
  "card_number",
  "cvv",
];

const SENSITIVE_QUERY_PARAMS = new Set([
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "key",
  "api_key",
  "apikey",
  "secret",
  "password",
  "passwd",
  "auth",
  "sig",
  "signature",
  "session",
  "session_id",
]);

const BEARER_PATTERN = /\b(Bearer|Basic)\s+[A-Za-z0-9\-._~+/]+=*/gi;
const URL_IN_TEXT_PATTERN = /https?:\/\/[^\s"'<>]+/gi;

export interface RedactOptions {
  extraKeys?: string[];
  maxDepth?: number;
}

function isSensitiveKey(key: string, extraKeys?: Set<string>): boolean {
  const normalized = key.toLowerCase();
  if (extraKeys?.has(normalized)) return true;
  return SENSITIVE_KEY_PATTERNS.some((pattern) => normalized.includes(pattern));
}

/** Scrubs userinfo credentials and sensitive query parameters from a URL string. */
export function redactUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    let mutated = false;
    if (parsed.username || parsed.password) {
      parsed.username = REDACTED;
      parsed.password = parsed.password ? REDACTED : "";
      mutated = true;
    }
    for (const key of parsed.searchParams.keys()) {
      if (SENSITIVE_QUERY_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.set(key, REDACTED);
        mutated = true;
      }
    }
    if (!mutated) return rawUrl;
    return parsed.toString().replaceAll("%5BREDACTED%5D", REDACTED);
  } catch {
    return rawUrl;
  }
}

/** Scrubs bearer tokens and URLs with credentials/secret query params from arbitrary text. */
export function redactString(input: string): string {
  const withScrubbedAuth = input.replace(BEARER_PATTERN, `$1 ${REDACTED}`);
  return withScrubbedAuth.replace(URL_IN_TEXT_PATTERN, (match) => redactUrl(match));
}

function redactError(err: Error, seen: WeakSet<object>, depth: number, maxDepth: number, extraKeys?: Set<string>): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: err.name,
    message: redactString(err.message),
  };
  if (err.stack) out.stack = redactString(err.stack);
  const record = err as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key === "name" || key === "message" || key === "stack") continue;
    out[key] = isSensitiveKey(key, extraKeys)
      ? REDACTED
      : redactInner(record[key], seen, depth + 1, maxDepth, extraKeys);
  }
  return out;
}

function redactInner(
  value: unknown,
  seen: WeakSet<object>,
  depth: number,
  maxDepth: number,
  extraKeys?: Set<string>,
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactString(value);
  if (typeof value !== "object") return value;
  if (value instanceof Date || value instanceof RegExp) return value;

  if (depth >= maxDepth) return "[MaxDepth]";
  if (seen.has(value)) return "[Circular]";
  seen.add(value);

  if (value instanceof Error) {
    return redactError(value, seen, depth, maxDepth, extraKeys);
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactInner(item, seen, depth + 1, maxDepth, extraKeys));
  }

  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKey(key, extraKeys)) {
      result[key] = REDACTED;
    } else {
      result[key] = redactInner(entry, seen, depth + 1, maxDepth, extraKeys);
    }
  }
  return result;
}

/** Recursively scrubs PII, credentials, and secret fields from values before logging or reporting. */
export function redact<T>(value: T, options: RedactOptions = {}): T {
  const maxDepth = options.maxDepth ?? 10;
  const extraKeys = options.extraKeys
    ? new Set(options.extraKeys.map((k) => k.toLowerCase()))
    : undefined;
  return redactInner(value, new WeakSet<object>(), 0, maxDepth, extraKeys) as T;
}
