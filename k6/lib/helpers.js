import http from "k6/http";
import { check } from "k6";

export const BASE_URL = __ENV.BASE_URL || "http://localhost:4000";
export const WEB_URL = __ENV.WEB_URL || "http://localhost:3000";
export const TEST_EMAIL = __ENV.TEST_EMAIL || "loadtest@example.com";
export const TEST_PASSWORD = __ENV.TEST_PASSWORD || "LoadTestPass123!";
export const TEST_VIDEO_ID = __ENV.TEST_VIDEO_ID || "dQw4w9WgXcQ";
export const TEST_USER_COUNT = Math.max(1, Number(__ENV.TEST_USER_COUNT || 20));

export function buildCookieHeader(res) {
  const cookies = res.cookies || {};
  return Object.entries(cookies)
    .map(([name, vals]) => (vals && vals[0] ? `${name}=${vals[0].value}` : ""))
    .filter(Boolean)
    .join("; ");
}

export function indexedEmail(baseEmail, index) {
  const at = baseEmail.indexOf("@");
  if (at === -1) return `${baseEmail}-u${index}`;
  return `${baseEmail.slice(0, at)}-u${index}${baseEmail.slice(at)}`;
}

/**
 * Authenticates a single user and returns { cookie, bearer, email }.
 * Uses sign-in first and falls back to sign-up without polluting http_req_failed.
 */
export function authenticate(
  email = TEST_EMAIL,
  password = TEST_PASSWORD,
  name = "Load Test User"
) {
  const probeCallback = http.expectedStatuses(200, 400, 401, 403, 422);
  const headers = {
    "Content-Type": "application/json",
    Origin: BASE_URL,
  };

  let res = http.post(
    `${BASE_URL}/api/auth/sign-in/email`,
    JSON.stringify({ email, password }),
    { headers, responseCallback: probeCallback }
  );

  if (res.status !== 200) {
    res = http.post(
      `${BASE_URL}/api/auth/sign-up/email`,
      JSON.stringify({ email, password, name }),
      { headers }
    );
  }

  check(res, { "auth succeeded": (r) => r.status === 200 });

  return {
    email,
    cookie: buildCookieHeader(res),
    bearer: res.headers["Set-Auth-Token"] || res.headers["set-auth-token"] || "",
  };
}

/**
 * Authenticates a pool of N distinct users in setup() for multi-user load tests.
 */
export function authenticatePool(count = TEST_USER_COUNT) {
  const users = [];
  for (let i = 0; i < count; i++) {
    users.push(authenticate(indexedEmail(TEST_EMAIL, i), TEST_PASSWORD, `Load Test User ${i}`));
  }
  return { users };
}

export function pickUserAuth(data) {
  if (data?.users && data.users.length > 0) {
    return data.users[(__VU - 1) % data.users.length];
  }
  return data;
}

export function warmLyricsCache(videoId = TEST_VIDEO_ID) {
  const res = http.get(
    `${BASE_URL}/api/lyrics?videoId=${videoId}&title=Never+Gonna+Give+You+Up&artist=Rick+Astley`
  );
  check(res, { "lyrics warmup 200": (r) => r.status === 200 });
}

export function makeHeaders(auth) {
  const baseHeaders = { Origin: BASE_URL };
  if (auth?.cookie) baseHeaders.Cookie = auth.cookie;
  if (auth?.bearer) baseHeaders.Authorization = `Bearer ${auth.bearer}`;

  return {
    baseHeaders,
    jsonHeaders: {
      ...baseHeaders,
      "Content-Type": "application/json",
    },
  };
}

export function telemetryPayload(route = "/watch") {
  return JSON.stringify({
    events: [
      {
        message: "k6 synthetic telemetry event",
        level: "info",
        route,
        source: "k6",
        timestamp: new Date().toISOString(),
      },
    ],
  });
}
