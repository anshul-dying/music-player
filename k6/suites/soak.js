import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  TEST_USER_COUNT,
  TEST_VIDEO_ID,
  authenticatePool,
  makeHeaders,
  pickUserAuth,
  telemetryPayload,
  warmLyricsCache,
} from "../lib/helpers.js";

const SOAK_DURATION = __ENV.SOAK_DURATION || "5m";

export const options = {
  stages: [
    { duration: "30s", target: 50 },
    { duration: SOAK_DURATION, target: 50 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<300", "p(99)<700"],
  },
};

export function setup() {
  const pool = authenticatePool(TEST_USER_COUNT);
  warmLyricsCache();
  return pool;
}

export default function (data) {
  const { baseHeaders, jsonHeaders } = makeHeaders(pickUserAuth(data));
  const roll = Math.random();

  if (roll < 0.3) {
    check(http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.55) {
    check(http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.7) {
    check(http.get(`${BASE_URL}/api/auth/get-session`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.85) {
    check(http.get(`${BASE_URL}/api/profile/stats?range=30d`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.92) {
    check(
      http.post(
        `${BASE_URL}/api/history`,
        JSON.stringify({ videoId: TEST_VIDEO_ID, msPlayed: 20000 }),
        { headers: jsonHeaders }
      ),
      { "201": (r) => r.status === 201 }
    );
  } else if (roll < 0.96) {
    check(
      http.post(`${BASE_URL}/api/telemetry/errors`, telemetryPayload("/soak"), {
        headers: jsonHeaders,
      }),
      { "202": (r) => r.status === 202 }
    );
  } else {
    check(http.get(`${BASE_URL}/api/account/export`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  }

  sleep(0.25);
}
