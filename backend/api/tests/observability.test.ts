import { describe, it, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { buildServer } from "../src/server.js";
import { logger } from "../src/logger.js";
import { createAuthUser, type AuthUser } from "./helpers.js";

describe("Observability: requestId, error envelope & telemetry ingestion", () => {
  let app: FastifyInstance;
  let user: AuthUser;

  before(async () => {
    app = await buildServer({ logger: false });
    app.get("/__boom", async () => {
      throw new Error("Failed query: select * from secret_table where token = 'abc'");
    });
    await app.ready();
    user = await createAuthUser(app, "observability");
  });

  after(async () => {
    await app.close();
  });

  describe("x-request-id & error envelope", () => {
    it("generates an x-request-id header when none is provided", async () => {
      const res = await app.inject({ method: "GET", url: "/healthz" });
      assert.equal(res.statusCode, 200);
      const headerId = res.headers["x-request-id"];
      assert.equal(typeof headerId, "string");
      assert.ok(String(headerId).length > 0);
    });

    it("echoes incoming x-request-id in response header and 400 validation envelope", async () => {
      const reqId = "req-test-400-123";
      const res = await app.inject({
        method: "POST",
        url: "/api/playlists",
        headers: { ...user.headers, "x-request-id": reqId },
        payload: {},
      });
      assert.equal(res.statusCode, 400);
      assert.equal(res.headers["x-request-id"], reqId);
      const body = JSON.parse(res.body);
      assert.equal(body.error, "name_required");
      assert.equal(body.code, "name_required");
      assert.equal(body.requestId, reqId);
      assert.ok(Array.isArray(body.issues) && body.issues.length > 0);
    });

    it("includes requestId in 500 error envelope without leaking internal error message", async () => {
      const reqId = "req-test-500-456";
      const res = await app.inject({
        method: "GET",
        url: "/__boom",
        headers: { "x-request-id": reqId },
      });
      assert.equal(res.statusCode, 500);
      assert.equal(res.headers["x-request-id"], reqId);
      assert.ok(!res.body.includes("Failed query"));
      assert.ok(!res.body.includes("secret_table"));
      const body = JSON.parse(res.body);
      assert.equal(body.statusCode, 500);
      assert.equal(body.message, "Internal Server Error");
      assert.equal(body.requestId, reqId);
    });
  });

  describe("POST /api/telemetry/errors", () => {
    it("accepts valid events, logs at error/warn level, and redacts secrets", async () => {
      const loggedErrors: Array<{ obj: Record<string, unknown>; msg?: string }> = [];
      const loggedWarns: Array<{ obj: Record<string, unknown>; msg?: string }> = [];
      const errMock = mock.method(logger, "error", (obj: Record<string, unknown>, msg?: string) => {
        loggedErrors.push({ obj, msg });
      });
      const warnMock = mock.method(logger, "warn", (obj: Record<string, unknown>, msg?: string) => {
        loggedWarns.push({ obj, msg });
      });

      try {
        const res = await app.inject({
          method: "POST",
          url: "/api/telemetry/errors",
          headers: { "x-request-id": "req-telemetry-1" },
          payload: {
            events: [
              {
                message: "Request failed with Bearer supersecrettoken123",
                level: "error",
                source: "web",
                metadata: { password: "my-secret-password", safe: "ok" },
                timestamp: new Date().toISOString(),
              },
              {
                message: "Slow playback buffer",
                level: "warn",
                source: "player-core",
                timestamp: new Date().toISOString(),
              },
            ],
          },
        });

        assert.equal(res.statusCode, 202, res.body);
        assert.deepEqual(JSON.parse(res.body), { accepted: 2 });
        assert.equal(loggedErrors.length, 1);
        assert.equal(loggedWarns.length, 1);

        const telemetry = loggedErrors[0].obj.telemetry as Record<string, unknown>;
        assert.equal(telemetry.serverRequestId, "req-telemetry-1");
        assert.ok(!String(telemetry.message).includes("supersecrettoken123"));
        assert.equal((telemetry.metadata as Record<string, unknown>).password, "[REDACTED]");
        assert.equal((telemetry.metadata as Record<string, unknown>).safe, "ok");
      } finally {
        errMock.mock.restore();
        warnMock.mock.restore();
      }
    });

    it("rejects empty batches, batches > 20 events, and oversized messages", async () => {
      const emptyRes = await app.inject({
        method: "POST",
        url: "/api/telemetry/errors",
        payload: { events: [] },
      });
      assert.equal(emptyRes.statusCode, 400);

      const tooMany = Array.from({ length: 21 }, (_, idx) => ({
        message: `err-${idx}`,
        timestamp: new Date().toISOString(),
      }));
      const batchRes = await app.inject({
        method: "POST",
        url: "/api/telemetry/errors",
        payload: { events: tooMany },
      });
      assert.equal(batchRes.statusCode, 400);

      const longMsgRes = await app.inject({
        method: "POST",
        url: "/api/telemetry/errors",
        payload: {
          events: [{ message: "x".repeat(2001), timestamp: new Date().toISOString() }],
        },
      });
      assert.equal(longMsgRes.statusCode, 400);
    });

    it("enforces dedicated IP rate limit on POST /api/telemetry/errors", async () => {
      const limitedApp = await buildServer({
        logger: false,
        rateLimit: { enabled: true, globalMax: 100, globalTimeWindow: "1 minute" },
      });
      await limitedApp.ready();
      try {
        for (let i = 0; i < 30; i++) {
          const okRes = await limitedApp.inject({
            method: "POST",
            url: "/api/telemetry/errors",
            payload: { events: [{ message: "ok", timestamp: new Date().toISOString() }] },
          });
          assert.equal(okRes.statusCode, 202, `expected 202 on ${i}`);
        }
        const blockedRes = await limitedApp.inject({
          method: "POST",
          url: "/api/telemetry/errors",
          payload: { events: [{ message: "ok", timestamp: new Date().toISOString() }] },
        });
        assert.equal(blockedRes.statusCode, 429);
      } finally {
        await limitedApp.close();
      }
    });
  });
});
