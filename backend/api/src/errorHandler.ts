import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { AppError, isAppError, serializeError } from "@mp/observability";
import { getRequestId } from "@mp/observability/node";
import { InvalidRequestError } from "./routes/schemas.js";

/**
 * Validation failures become a 400 with the issue list, AppErrors and 4xx errors
 * serialize to a safe envelope with `requestId`, and 5xx / non-operational errors
 * are logged and answered with a generic 5xx so internal details never leak.
 */
export function errorHandler(err: FastifyError, req: FastifyRequest, reply: FastifyReply) {
  const requestId = getRequestId() ?? (typeof req.id === "string" && req.id ? req.id : undefined);

  if (err instanceof InvalidRequestError) {
    return reply.status(err.statusCode).send(err.toBody(requestId));
  }

  // Plugins such as @fastify/rate-limit throw plain response objects, send those as they are.
  if (!(err instanceof Error)) {
    const statusCode =
      typeof (err as { statusCode?: unknown }).statusCode === "number" &&
      (err as { statusCode: number }).statusCode >= 400
        ? (err as { statusCode: number }).statusCode
        : 500;
    return reply.status(statusCode).send(err);
  }

  const envelope = serializeError(err, { requestId });

  if (envelope.statusCode >= 500 || (isAppError(err) && !err.isOperational)) {
    req.log.error({ err, requestId }, "request failed");
  } else if (err instanceof AppError) {
    req.log.warn({ err, requestId, code: err.code }, "request rejected");
  }

  return reply.status(envelope.statusCode).send(envelope);
}
