import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { registerProcessHooks, runWithContext } from "@mp/observability/node";
import { auth, trustedOrigins } from "./auth.js";
import { errorHandler } from "./errorHandler.js";
import { logger, toFastifyLogger } from "./logger.js";
import { playlistsRoutes } from "./routes/playlists.js";
import { likesRoutes } from "./routes/likes.js";
import { historyRoutes } from "./routes/history.js";
import { lyricsRoutes } from "./routes/lyrics.js";
import { importRoutes } from "./routes/import.js";
import { spotifyAuthRoutes } from "./routes/spotifyAuth.js";
import { accountRoutes } from "./routes/account.js";
import { profileRoutes } from "./routes/profile.js";
import { telemetryRoutes } from "./routes/telemetry.js";
import {
  createCredentialRateLimiter,
  getRateLimitPluginOptions,
  type RateLimitOptions,
} from "./rateLimit.js";
import { parseTrustProxy } from "./trustProxy.js";
import { closeDb } from "@mp/db";
import { closeRedis, waitForRedisReady } from "./redis.js";
import { closeImportQueue } from "./spotify/queue.js";

export interface BuildServerOptions {
  logger?: boolean;
  rateLimit?: RateLimitOptions;
}

export async function buildServer(opts?: BuildServerOptions): Promise<FastifyInstance> {
  const isTest = process.env.NODE_ENV === "test";
  const loggerEnabled = opts?.logger ?? !isTest;
  const app = Fastify({
    ...(loggerEnabled ? { loggerInstance: toFastifyLogger(logger) } : { logger: false }),
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
    genReqId: (req) => {
      const incoming = req.headers["x-request-id"];
      if (typeof incoming === "string" && incoming.trim().length > 0) {
        return incoming.trim().slice(0, 128);
      }
      return randomUUID();
    },
  });

  app.addHook("onRequest", (req, reply, done) => {
    const requestId = typeof req.id === "string" && req.id ? req.id : randomUUID();
    reply.header("x-request-id", requestId);
    const path = req.raw.url?.split("?")[0] ?? req.url;
    runWithContext({ requestId, method: req.method, path }, () => {
      done();
    });
  });

  await app.register(cors, {
    origin: trustedOrigins,
    credentials: true,
    exposedHeaders: ["set-auth-token"],
  });

  await app.register(cookie);

  // Rate limiting: enabled by default in prod/dev, configurable in tests
  const rateLimitEnabled = opts?.rateLimit?.enabled ?? !isTest;
  if (rateLimitEnabled) {
    await app.register(rateLimit, getRateLimitPluginOptions(opts?.rateLimit));
    await waitForRedisReady();
  }
  const limitCredentials = rateLimitEnabled ? createCredentialRateLimiter(app) : undefined;

  // Better Auth mounts all of /api/auth/*. Handled in onRequest so Fastify's
  // body parser never consumes the stream — Better Auth parses it itself.
  app.addHook("onRequest", async (req, reply) => {
    const url = req.raw.url?.split("?")[0];
    if (
      url?.startsWith("/api/auth/spotify/") ||
      url === "/api/auth/desktop-callback" ||
      url === "/api/auth/desktop-google"
    ) {
      return;
    }
    if (url !== "/api/auth" && !url?.startsWith("/api/auth/")) return;
    if (await limitCredentials?.(req, reply)) return reply;
    // Better Auth keys its own limiter on X-Forwarded-For and only accepts a
    // single value, so hand it the address Fastify resolved through trustProxy.
    req.raw.headers["x-forwarded-for"] = req.ip;
    reply.raw.setHeader("x-request-id", String(req.id));
    // reply.hijack() bypasses Fastify's onSend hook (where @fastify/cors adds headers),
    // so apply CORS headers directly on reply.raw for Better Auth responses.
    const origin = req.headers.origin;
    if (origin && trustedOrigins.includes(origin)) {
      reply.raw.setHeader("Access-Control-Allow-Origin", origin);
      reply.raw.setHeader("Access-Control-Allow-Credentials", "true");
      reply.raw.setHeader("Access-Control-Expose-Headers", "set-auth-token");
      reply.raw.setHeader("Vary", "Origin");
    }
    reply.hijack();
    toNodeHandler(auth)(req.raw, reply.raw);
  });

  app.setErrorHandler(errorHandler);

  app.get("/healthz", async () => ({ ok: true, ts: Date.now() }));

  app.get("/api/auth/desktop-google", async (req, reply) => {
    const res = await auth.api.signInSocial({
      headers: fromNodeHeaders(req.headers),
      body: {
        provider: "google",
        callbackURL: "/api/auth/desktop-callback",
      },
      asResponse: true,
    });
    for (const c of res.headers.getSetCookie()) {
      reply.header("set-cookie", c);
    }
    const data = (await res.json()) as { url?: string };
    if (!data?.url) {
      return reply.code(500).send({ error: "Google OAuth is not configured" });
    }
    return reply.redirect(data.url);
  });

  app.get("/api/auth/desktop-callback", async (req, reply) => {
    const res = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      asResponse: true,
    });
    const token = res.headers.get("set-auth-token");
    const target = token
      ? `ganegan://auth/callback?token=${encodeURIComponent(token)}`
      : "ganegan://auth/callback";
    return reply.redirect(target);
  });

  await app.register(playlistsRoutes, { prefix: "/api/playlists" });
  await app.register(likesRoutes, { prefix: "/api/likes" });
  await app.register(historyRoutes, { prefix: "/api/history" });
  await app.register(lyricsRoutes, { prefix: "/api/lyrics" });
  await app.register(importRoutes, { prefix: "/api/import" });
  await app.register(spotifyAuthRoutes, { prefix: "/api/auth/spotify" });
  await app.register(accountRoutes, { prefix: "/api/account" });
  await app.register(profileRoutes, { prefix: "/api/profile" });
  await app.register(telemetryRoutes, { prefix: "/api/telemetry" });

  app.addHook("onClose", async () => {
    await closeImportQueue();
    await closeDb();
    await closeRedis();
  });

  return app;
}

// Only start the server when run directly (e.g. tsx src/server.ts)
const isMain =
  process.argv[1] &&
  (process.argv[1].endsWith("/server.ts") ||
    process.argv[1].endsWith("/server.js") ||
    (import.meta.url && fileURLToPath(import.meta.url) === process.argv[1]));

if (isMain) {
  void (async () => {
    const app = await buildServer();
    registerProcessHooks({
      logger,
      onShutdown: async () => {
        await app.close();
      },
    });
    const port = Number(process.env.PORT ?? 4000);
    await app.listen({ port, host: "0.0.0.0" });
    app.log.info(`api listening on :${port}`);
  })();
}
