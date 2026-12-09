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

export const options = {
  stages: [
    { duration: "20s", target: 50 },
    { duration: "30s", target: 150 },
    { duration: "30s", target: 300 },
    { duration: "20s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<1000"],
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

  if (roll < 0.25) {
    check(http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.5) {
    check(http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.65) {
    check(http.get(`${BASE_URL}/api/auth/get-session`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.8) {
    check(http.get(`${BASE_URL}/api/history`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.9) {
    check(http.get(`${BASE_URL}/api/profile/stats?range=30d`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.95) {
    check(
      http.post(
        `${BASE_URL}/api/history`,
        JSON.stringify({ videoId: TEST_VIDEO_ID, msPlayed: 10000 }),
        { headers: jsonHeaders }
      ),
      { "201": (r) => r.status === 201 }
    );
  } else {
    check(
      http.post(`${BASE_URL}/api/telemetry/errors`, telemetryPayload("/stress"), {
        headers: jsonHeaders,
      }),
      { "202": (r) => r.status === 202 }
    );
  }

  sleep(0.05);
}
