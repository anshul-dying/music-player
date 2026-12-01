import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REDACTED, redact, redactString, redactUrl } from "../src/index.js";

describe("redact", () => {
  it("scrubs sensitive object keys recursively", () => {
    const input = {
      user: "alice",
      password: "my-password",
      headers: {
        authorization: "Bearer secret-jwt",
        cookie: "session=xyz",
        "x-request-id": "req-1",
      },
      nested: [{ apiKey: "key-123", ok: true }],
    };

    const output = redact(input);
    assert.equal(output.user, "alice");
    assert.equal(output.password, REDACTED);
    assert.equal(output.headers.authorization, REDACTED);
    assert.equal(output.headers.cookie, REDACTED);
    assert.equal(output.headers["x-request-id"], "req-1");
    assert.equal(output.nested[0].apiKey, REDACTED);
    assert.equal(output.nested[0].ok, true);
  });

  it("supports extraKeys option", () => {
    const output = redact({ customField: "sensitive", normal: "ok" }, { extraKeys: ["customField"] });
    assert.equal(output.customField, REDACTED);
    assert.equal(output.normal, "ok");
  });

  it("scrubs URL credentials and sensitive query parameters", () => {
    const cleaned = redactUrl("https://admin:s3cr3t@example.com/watch?v=abc123&token=my-tok&sig=xyz");
    assert.equal(
      cleaned,
      `https://${REDACTED}:${REDACTED}@example.com/watch?v=abc123&token=${REDACTED}&sig=${REDACTED}`,
    );
  });

  it("scrubs bearer tokens and URLs inside strings", () => {
    const msg = redactString("Failed calling https://example.com/a?access_token=123 with Bearer abc.def.ghi");
    assert.ok(!msg.includes("123"));
    assert.ok(!msg.includes("abc.def.ghi"));
    assert.ok(msg.includes(`Bearer ${REDACTED}`));
  });

  it("handles circular references safely", () => {
    const obj: Record<string, unknown> = { name: "loop" };
    obj.self = obj;
    const output = redact(obj);
    assert.equal(output.name, "loop");
    assert.equal(output.self, "[Circular]");
  });
});
