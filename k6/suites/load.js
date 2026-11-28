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
  stages: [
    { duration: "20s", target: 20 },
    { duration: "1m", target: 60 },
    { duration: "20s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<250", "p(99)<600"],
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

  if (roll < 0.15) {
    group("healthz", () => {
      check(http.get(`${BASE_URL}/healthz`), { "200": (r) => r.status === 200 });
    });
  } else if (roll < 0.35) {
    group("get playlists", () => {
      check(http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.5) {
    group("get likes", () => {
      check(http.get(`${BASE_URL}/api/likes`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.65) {
    group("get history", () => {
      check(http.get(`${BASE_URL}/api/history`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.78) {
    group("get cached lyrics", () => {
      check(http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.88) {
    group("get profile stats", () => {
      check(http.get(`${BASE_URL}/api/profile/stats?range=30d`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.94) {
    group("post history", () => {
      const res = http.post(
        `${BASE_URL}/api/history`,
        JSON.stringify({
          videoId: TEST_VIDEO_ID,
          msPlayed: 30000,
          title: "Never Gonna Give You Up",
          artist: "Rick Astley",
          durationSec: 213,
        }),
        { headers: jsonHeaders }
      );
      check(res, { "201": (r) => r.status === 201 });
    });
  } else if (roll < 0.98) {
    group("toggle like", () => {
      const trackId = `k6_${__VU}_${__ITER % 10}`;
      check(
        http.put(
          `${BASE_URL}/api/likes/${trackId}`,
          JSON.stringify({ title: "Load Test Track", artist: "k6" }),
          { headers: jsonHeaders }
        ),
        { "put 200": (r) => r.status === 200 }
      );
      check(http.del(`${BASE_URL}/api/likes/${trackId}`, null, { headers: baseHeaders }), {
        "del 200": (r) => r.status === 200,
      });
    });
  } else {
    group("playlist lifecycle", () => {
      const createRes = http.post(
        `${BASE_URL}/api/playlists`,
        JSON.stringify({ name: `k6-pl-${__VU}-${__ITER}` }),
        { headers: jsonHeaders }
      );
      if (check(createRes, { "playlist 201": (r) => r.status === 201 })) {
        const plId = createRes.json("playlist.id");
        check(
          http.post(
            `${BASE_URL}/api/playlists/${plId}/tracks`,
            JSON.stringify({
              tracks: [{ videoId: TEST_VIDEO_ID, title: "Track", artist: "Artist" }],
            }),
            { headers: jsonHeaders }
          ),
          { "add track 201": (r) => r.status === 201 }
        );
        check(http.del(`${BASE_URL}/api/playlists/${plId}`, null, { headers: baseHeaders }), {
          "del playlist 200": (r) => r.status === 200,
        });
      }
    });
  }

  sleep(0.2);
}
