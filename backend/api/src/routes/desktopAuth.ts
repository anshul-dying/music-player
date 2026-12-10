import type { FastifyInstance } from "fastify";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../auth.js";
import { getRedisClient } from "../redis.js";

const TICKET_TTL_SEC = 120;
const memoryTickets = new Map<string, { token: string; expiresAt: number }>();

async function saveTicket(ticket: string, token: string): Promise<void> {
  const redis = getRedisClient();
  if (redis && redis.status === "ready") {
    await redis.set(`desktop:auth:${ticket}`, token, "EX", TICKET_TTL_SEC);
    return;
  }
  memoryTickets.set(ticket, { token, expiresAt: Date.now() + TICKET_TTL_SEC * 1000 });
}

async function consumeTicket(ticket: string): Promise<string | null> {
  const redis = getRedisClient();
  if (redis && redis.status === "ready") {
    const key = `desktop:auth:${ticket}`;
    const token = await redis.get(key);
    if (token) await redis.del(key);
    return token;
  }
  const entry = memoryTickets.get(ticket);
  if (!entry) return null;
  memoryTickets.delete(ticket);
  return entry.expiresAt > Date.now() ? entry.token : null;
}

export async function desktopAuthRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Querystring: { ticket?: string } }>("/desktop-google", async (req, reply) => {
    const ticket = req.query.ticket?.trim();
    const callbackURL = ticket
      ? `/api/auth/desktop-callback?ticket=${encodeURIComponent(ticket)}`
      : "/api/auth/desktop-callback";

    const res = await auth.api.signInSocial({
      headers: fromNodeHeaders(req.headers),
      body: { provider: "google", callbackURL },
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

  app.get<{ Querystring: { ticket?: string } }>("/desktop-callback", async (req, reply) => {
    const ticket = req.query.ticket?.trim();
    const res = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      asResponse: true,
    });
    const sessionPayload = res.ok
      ? ((await res.json().catch(() => null)) as { session?: { token?: string } } | null)
      : null;
    const token =
      res.headers.get("set-auth-token") ??
      req.cookies["better-auth.session_token"] ??
      req.cookies["__Secure-better-auth.session_token"] ??
      sessionPayload?.session?.token ??
      null;
    if (sessionPayload?.session && token && ticket) {
      await saveTicket(ticket, token);
    }

    const deepLink = token
      ? `ganegan://auth/callback?token=${encodeURIComponent(token)}`
      : "ganegan://auth/callback";

    reply.type("text/html; charset=utf-8");
    return `<!doctype html><html><body style="font-family:system-ui;background:#09090b;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>Signed in to GaneGan</h2><p style="color:#a1a1aa">You can close this tab and return to the desktop app.</p><script>window.location.href=${JSON.stringify(deepLink)};</script></div></body></html>`;
  });

  app.get<{ Querystring: { ticket?: string } }>("/desktop-poll", async (req, reply) => {
    const ticket = req.query.ticket?.trim();
    if (!ticket) return reply.code(400).send({ token: null });
    const token = await consumeTicket(ticket);
    return { token };
  });
}
