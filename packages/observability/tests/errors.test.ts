import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AppError,
  AuthError,
  ConflictError,
  ErrorCode,
  InternalError,
  NotFoundError,
  RateLimitError,
  UpstreamError,
  ValidationError,
  isAppError,
  serializeError,
} from "../src/index.js";

describe("AppError hierarchy", () => {
  it("constructs subclasses with expected defaults", () => {
    const val = new ValidationError("Bad payload", {
      issues: [{ path: "name", message: "name_required" }],
    });
    assert.equal(val.statusCode, 400);
    assert.equal(val.code, ErrorCode.VALIDATION_ERROR);
    assert.equal(val.isOperational, true);
    assert.equal(isAppError(val), true);

    const auth401 = new AuthError();
    assert.equal(auth401.statusCode, 401);
    assert.equal(auth401.code, ErrorCode.UNAUTHORIZED);

    const auth403 = new AuthError("Forbidden", { statusCode: 403 });
    assert.equal(auth403.statusCode, 403);
    assert.equal(auth403.code, ErrorCode.FORBIDDEN);

    const notFound = new NotFoundError("Playlist missing");
    assert.equal(notFound.statusCode, 404);
    assert.equal(notFound.code, ErrorCode.NOT_FOUND);

    const conflict = new ConflictError();
    assert.equal(conflict.statusCode, 409);

    const rateLimit = new RateLimitError("Slow down", { retryAfterSec: 30 });
    assert.equal(rateLimit.statusCode, 429);
    assert.equal(rateLimit.retryAfterSec, 30);

    const upstream = new UpstreamError("YouTube 503", { statusCode: 503 });
    assert.equal(upstream.statusCode, 503);
    assert.equal(upstream.code, ErrorCode.SERVICE_UNAVAILABLE);
    assert.equal(upstream.isOperational, true);

    const cause = new Error("ECONNREFUSED");
    const internal = new InternalError("DB crash", { cause });
    assert.equal(internal.statusCode, 500);
    assert.equal(internal.isOperational, false);
    assert.equal(internal.cause, cause);
  });
});

describe("serializeError", () => {
  it("serializes operational 4xx AppError with issues and redacted details", () => {
    const err = new ValidationError("Invalid request", {
      issues: [{ path: "name", message: "Required" }],
      details: { field: "name", token: "secret-val" },
    });

    const body = serializeError(err, { requestId: "req_123" });
    assert.deepEqual(body, {
      statusCode: 400,
      error: "Bad Request",
      code: ErrorCode.VALIDATION_ERROR,
      message: "Invalid request",
      requestId: "req_123",
      issues: [{ path: "name", message: "Required" }],
      details: { field: "name", token: "[REDACTED]" },
    });
  });

  it("preserves legacy validation error codes in the error field", () => {
    const err = new ValidationError("Invalid request", {
      code: ErrorCode.name_required,
      issues: [{ path: "name", message: "name_required" }],
    });

    const body = serializeError(err, { requestId: "req_legacy" });
    assert.equal(body.statusCode, 400);
    assert.equal(body.error, "name_required");
    assert.equal(body.code, "name_required");
    assert.equal(body.requestId, "req_legacy");
  });

  it("strips message, details, and SQL text for 5xx and non-operational errors", () => {
    const internal = new InternalError("SELECT * FROM users WHERE password = '123'", {
      details: { sql: "SELECT 1" },
    });
    const body1 = serializeError(internal, { requestId: "req_500" });
    assert.deepEqual(body1, {
      statusCode: 500,
      error: "Internal Server Error",
      code: ErrorCode.INTERNAL_ERROR,
      message: "Internal Server Error",
      requestId: "req_500",
    });

    const nonOp4xx = new AppError("Secret bug", {
      statusCode: 400,
      isOperational: false,
      details: { secret: "abc" },
    });
    const body2 = serializeError(nonOp4xx, { requestId: "req_nonop" });
    assert.equal(body2.statusCode, 500);
    assert.equal(body2.message, "Internal Server Error");
    assert.equal(body2.details, undefined);

    const rawErr = new Error("ECONNRESET 10.0.0.1:5432");
    const body3 = serializeError(rawErr, { requestId: "req_raw" });
    assert.equal(body3.statusCode, 500);
    assert.equal(body3.message, "Internal Server Error");

    const unknownBody = serializeError("unexpected string", { requestId: "req_str" });
    assert.equal(unknownBody.statusCode, 500);
    assert.equal(unknownBody.message, "Internal Server Error");
  });
});
