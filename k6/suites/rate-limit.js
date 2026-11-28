import http from "k6/http";
import { check } from "k6";
import { BASE_URL } from "../lib/helpers.js";

/**
 * Run this against the API started WITHOUT NODE_ENV=test (rate limiting enabled).
 * Verifies /healthz is allowlisted while /api/lyrics (30/min) triggers 429.
 */
export const options = {
  vus: 1,
  iterations: 40,
};

export default function () {
  const healthRes = http.get(`${BASE_URL}/healthz`);
  check(healthRes, { "healthz never rate-limited": (r) => r.status === 200 });

  const lyricsRes = http.get(`${BASE_URL}/api/lyrics?videoId=dQw4w9WgXcQ`, {
    responseCallback: http.expectedStatuses(200, 429),
  });

  if (__ITER < 30) {
    check(lyricsRes, { "under limit (200 or 429 if warm)": (r) => r.status === 200 || r.status === 429 });
  } else {
    check(lyricsRes, { "rate limited (429)": (r) => r.status === 429 });
  }
}
