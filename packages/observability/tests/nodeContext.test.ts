import assert from "node:assert/strict";
import { Writable } from "node:stream";
import { describe, it } from "node:test";
import {
  createNodeLogger,
  getContext,
  getRequestId,
  runWithContext,
  setContextValue,
  updateContext,
} from "../src/node/index.js";

describe("AsyncLocalStorage context propagation", () => {
  it("propagates and merges context across async boundaries", async () => {
    assert.equal(getContext(), undefined);
    assert.equal(getRequestId(), undefined);

    await runWithContext({ requestId: "req-1", route: "/api/playlists" }, async () => {
      assert.equal(getRequestId(), "req-1");
      await new Promise((resolve) => setTimeout(resolve, 5));
      setContextValue("userId", "user-42");
      updateContext({ method: "GET" });

      assert.deepEqual(getContext(), {
        requestId: "req-1",
        route: "/api/playlists",
        userId: "user-42",
        method: "GET",
      });

      await runWithContext({ jobId: "job-9" }, async () => {
        assert.equal(getContext()?.requestId, "req-1");
        assert.equal(getContext()?.jobId, "job-9");
      });

      assert.equal(getContext()?.jobId, undefined);
    });

    assert.equal(getContext(), undefined);
  });

  it("injects ALS context and redacts secrets in createNodeLogger", () => {
    const lines: string[] = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(chunk.toString());
        callback();
      },
    });

    const logger = createNodeLogger({
      name: "test-api",
      level: "info",
      pretty: false,
      destination,
    });

    runWithContext({ requestId: "req-log-1", userId: "u-7" }, () => {
      logger.info({ password: "secret", action: "login" }, "user login");
    });

    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0]) as Record<string, unknown>;
    assert.equal(parsed.requestId, "req-log-1");
    assert.equal(parsed.userId, "u-7");
    assert.equal(parsed.password, "[REDACTED]");
    assert.equal(parsed.action, "login");
    assert.equal(parsed.msg, "user login");
  });
});
