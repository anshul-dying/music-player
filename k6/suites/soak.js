import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  TEST_VIDEO_ID,
  authenticate,
  makeHeaders,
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
  const auth = authenticate();
  warmLyricsCache();
  return auth;
}

export default function (data) {
  const { baseHeaders, jsonHeaders } = makeHeaders(data);
  const roll = Math.random();

  if (roll < 0.4) {
    check(http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.75) {
    check(http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`), {
      "200": (r) => r.status === 200,
    });
  } else if (roll < 0.9) {
    check(http.get(`${BASE_URL}/api/profile/stats?range=30d`, { headers: baseHeaders }), {
      "200": (r) => r.status === 200,
    });
  } else {
    check(
      http.post(
        `${BASE_URL}/api/history`,
        JSON.stringify({ videoId: TEST_VIDEO_ID, msPlayed: 20000 }),
        { headers: jsonHeaders }
      ),
      { "201": (r) => r.status === 201 }
    );
  }

  sleep(0.25);
}
