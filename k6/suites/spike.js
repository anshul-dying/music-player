import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  TEST_VIDEO_ID,
  authenticate,
  makeHeaders,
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
  const auth = authenticate();
  warmLyricsCache();
  return auth;
}

export default function (data) {
  const { baseHeaders } = makeHeaders(data);
  const res =
    Math.random() < 0.5
      ? http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders })
      : http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`);

  check(res, { "200": (r) => r.status === 200 });
  sleep(0.1);
}
