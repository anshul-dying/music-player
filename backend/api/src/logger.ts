import type { FastifyBaseLogger } from "fastify";
import { createNodeLogger } from "@mp/observability/node";
import type { Logger } from "@mp/observability";

/** Shared structured logger for the API service. */
export const logger: Logger = createNodeLogger({ name: "api" });

/** Adapts an `@mp/observability` Logger to Fastify's `FastifyBaseLogger` interface. */
export function toFastifyLogger(base: Logger): FastifyBaseLogger {
  const adapt = (instance: Logger): FastifyBaseLogger => ({
    level: instance.level,
    trace: instance.trace as FastifyBaseLogger["trace"],
    debug: instance.debug as FastifyBaseLogger["debug"],
    info: instance.info as FastifyBaseLogger["info"],
    warn: instance.warn as FastifyBaseLogger["warn"],
    error: instance.error as FastifyBaseLogger["error"],
    fatal: instance.fatal as FastifyBaseLogger["fatal"],
    silent: () => {},
    child(bindings) {
      return adapt(instance.child(bindings));
    },
  });

  return adapt(base);
}
