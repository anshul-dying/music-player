import http from "k6/http";
import { check, group, sleep } from "k6";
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
  const pool = authenticatePool(TEST_USER_COUNT);
  warmLyricsCache();
  return pool;
}

export default function (data) {
  const { baseHeaders, jsonHeaders } = makeHeaders(pickUserAuth(data));
  const roll = Math.random();

  if (roll < 0.1) {
    group("healthz", () => {
      check(http.get(`${BASE_URL}/healthz`), { "200": (r) => r.status === 200 });
    });
  } else if (roll < 0.2) {
    group("get session", () => {
      check(http.get(`${BASE_URL}/api/auth/get-session`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.36) {
    group("get playlists", () => {
      check(http.get(`${BASE_URL}/api/playlists`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.48) {
    group("get likes", () => {
      check(http.get(`${BASE_URL}/api/likes`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.6) {
    group("get history", () => {
      check(http.get(`${BASE_URL}/api/history`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.72) {
    group("get cached lyrics", () => {
      check(http.get(`${BASE_URL}/api/lyrics?videoId=${TEST_VIDEO_ID}`), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.82) {
    group("get profile stats", () => {
      check(http.get(`${BASE_URL}/api/profile/stats?range=30d`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.86) {
    group("get spotify status", () => {
      check(http.get(`${BASE_URL}/api/auth/spotify/status`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.88) {
    group("get account export", () => {
      check(http.get(`${BASE_URL}/api/account/export`, { headers: baseHeaders }), {
        "200": (r) => r.status === 200,
      });
    });
  } else if (roll < 0.91) {
    group("post telemetry", () => {
      check(
        http.post(`${BASE_URL}/api/telemetry/errors`, telemetryPayload("/load"), {
          headers: jsonHeaders,
        }),
        { "202": (r) => r.status === 202 }
      );
    });
  } else if (roll < 0.95) {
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
        check(http.get(`${BASE_URL}/api/playlists/${plId}/tracks`, { headers: baseHeaders }), {
          "get tracks 200": (r) => r.status === 200,
        });
        check(http.get(`${BASE_URL}/api/playlists/${plId}/public`), {
          "get public 200": (r) => r.status === 200,
        });
        check(
          http.del(`${BASE_URL}/api/playlists/${plId}/tracks/${TEST_VIDEO_ID}`, null, {
            headers: baseHeaders,
          }),
          { "del track 200": (r) => r.status === 200 }
        );
        check(http.del(`${BASE_URL}/api/playlists/${plId}`, null, { headers: baseHeaders }), {
          "del playlist 200": (r) => r.status === 200,
        });
      }
    });
  }

  sleep(0.2);
}
