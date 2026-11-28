import http from "k6/http";
import { check, group, sleep } from "k6";
import {
  BASE_URL,
  TEST_VIDEO_ID,
  authenticate,
  makeHeaders,
  warmLyricsCache,
} from "../lib/helpers.js";

export const options = {
  vus: 2,
  duration: "10s",
  thresholds: {
    http_req_failed: ["rate==0"],
    http_req_duration: ["p(95)<300"],
  },
};

export function setup() {
  const auth = authenticate();
  warmLyricsCache();
  return auth;
}

export default function (data) {
  const { baseHeaders, jsonHeaders } = makeHeaders(data);

  group("healthz", () => {
    const res = http.get(`${BASE_URL}/healthz`);
    check(res, { "healthz 200": (r) => r.status === 200 });
  });

  group("reads", () => {
    check(http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders }), {
      "playlists 200": (r) => r.status === 200,
    });
    check(http.get(`${BASE_URL}/api/likes`, { headers: baseHeaders }), {
      "likes 200": (r) => r.status === 200,
    });
    check(http.get(`${BASE_URL}/api/history`, { headers: baseHeaders }), {
      "history 200": (r) => r.status === 200,
    });
    check(http.get(`${BASE_URL}/api/profile/stats?range=30d`, { headers: baseHeaders }), {
      "profile stats 200": (r) => r.status === 200,
    });
    check(http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`), {
      "lyrics 200": (r) => r.status === 200,
    });
  });

  group("writes", () => {
    const histRes = http.post(
      `${BASE_URL}/api/history`,
      JSON.stringify({
        videoId: TEST_VIDEO_ID,
        msPlayed: 15000,
        title: "Never Gonna Give You Up",
        artist: "Rick Astley",
        durationSec: 213,
      }),
      { headers: jsonHeaders }
    );
    check(histRes, { "history post 201": (r) => r.status === 201 });

    const trackId = `smoke_${__VU}_${__ITER}`;
    check(
      http.put(
        `${BASE_URL}/api/likes/${trackId}`,
        JSON.stringify({ title: "Smoke Track", artist: "k6" }),
        { headers: jsonHeaders }
      ),
      { "like put 200": (r) => r.status === 200 }
    );
    check(http.del(`${BASE_URL}/api/likes/${trackId}`, null, { headers: baseHeaders }), {
      "like del 200": (r) => r.status === 200,
    });
  });

  sleep(0.5);
}
