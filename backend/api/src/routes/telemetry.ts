import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { redact } from "@mp/observability";
import { getRequestId } from "@mp/observability/node";
import { auth } from "../auth.js";
import { logger } from "../logger.js";
import { telemetryRateLimitConfig } from "../rateLimit.js";
import { parseRequest } from "./schemas.js";

const logLevelSchema = z.enum(["trace", "debug", "info", "warn", "error", "fatal"]);

const breadcrumbSchema = z.object({
  timestamp: z.string().min(1).max(64),
  category: z.string().min(1).max(100),
  message: z.string().max(1000),
  level: logLevelSchema.optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

const telemetryEventSchema = z.object({
  message: z.string().min(1).max(2000),
  name: z.string().max(200).optional(),
  code: z.string().max(100).optional(),
  stack: z.string().max(10000).optional(),
  url: z.string().max(2048).optional(),
  route: z.string().max(500).optional(),
  requestId: z.string().max(128).optional(),
  source: z.string().max(100).optional(),
  release: z.string().max(100).optional(),
  level: logLevelSchema.optional(),
  breadcrumbs: z.array(breadcrumbSchema).max(50).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  timestamp: z.string().min(1).max(64),
});

export const telemetryErrorsBody = z.object({
  events: z.array(telemetryEventSchema).min(1).max(20),
});

const WARN_LEVELS = new Set(["trace", "debug", "info", "warn"]);

export const telemetryRoutes: FastifyPluginAsync = async (app) => {
  app.post("/errors", { ...telemetryRateLimitConfig, bodyLimit: 128 * 1024 }, async (req, reply) => {
    const { events } = parseRequest(telemetryErrorsBody, req.body ?? {});

    let userId: string | undefined;
    try {
      const session = await auth.api.getSession({ headers: req.headers });
      userId = session?.user?.id;
    } catch {
      // Unauthenticated client error telemetry is permitted
    }

    const serverRequestId = getRequestId();
    const userAgent = req.headers["user-agent"];

    for (const rawEvent of events) {
      const scrubbed = redact(rawEvent);
      const entry = {
        ...scrubbed,
        requestId: scrubbed.requestId ?? serverRequestId,
        serverRequestId,
        userId,
        userAgent,
        ip: req.ip,
      };

      if (scrubbed.level && WARN_LEVELS.has(scrubbed.level)) {
        logger.warn({ telemetry: entry }, scrubbed.message);
      } else {
        logger.error({ telemetry: entry }, scrubbed.message);
      }
    }

    return reply.status(202).send({ accepted: events.length });
  });
};
