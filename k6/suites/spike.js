import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  TEST_USER_COUNT,
  TEST_VIDEO_ID,
  authenticatePool,
  makeHeaders,
  pickUserAuth,
  warmLyricsCache,
} from "../lib/helpers.js";

export const options = {
  stages: [
    { duration: "15s", target: 10 },
    { duration: "10s", target: 250 }, // sudden spike
    { duration: "30s", target: 250 },
    { duration: "10s", target: 10 },  // recovery
    { duration: "20s", target: 10 },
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
  const { baseHeaders } = makeHeaders(pickUserAuth(data));
  const roll = Math.random();
  const res =
    roll < 0.35
      ? http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders })
      : roll < 0.65
        ? http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`)
        : roll < 0.85
          ? http.get(`${BASE_URL}/api/auth/get-session`, { headers: baseHeaders })
          : http.get(`${BASE_URL}/api/history`, { headers: baseHeaders });

  check(res, { "200": (r) => r.status === 200 });
  sleep(0.1);
}
