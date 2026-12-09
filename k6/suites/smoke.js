import http from "k6/http";
import { check, group, sleep } from "k6";
import {
  BASE_URL,
  TEST_VIDEO_ID,
  authenticatePool,
  makeHeaders,
  pickUserAuth,
  telemetryPayload,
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
  const pool = authenticatePool(2);
  warmLyricsCache();
  return pool;
}

export default function (data) {
  const { baseHeaders, jsonHeaders } = makeHeaders(pickUserAuth(data));

  group("healthz & auth", () => {
    check(http.get(`${BASE_URL}/healthz`), { "healthz 200": (r) => r.status === 200 });
    check(http.get(`${BASE_URL}/api/auth/get-session`, { headers: baseHeaders }), {
      "session 200": (r) => r.status === 200,
    });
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
    check(http.get(`${BASE_URL}/api/auth/spotify/status`, { headers: baseHeaders }), {
      "spotify status 200": (r) => r.status === 200,
    });
    check(http.get(`${BASE_URL}/api/account/export`, { headers: baseHeaders }), {
      "account export 200": (r) => r.status === 200,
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

    const plRes = http.post(
      `${BASE_URL}/api/playlists`,
      JSON.stringify({ name: `smoke-pl-${__VU}-${__ITER}` }),
      { headers: jsonHeaders }
    );
    if (check(plRes, { "playlist post 201": (r) => r.status === 201 })) {
      const plId = plRes.json("playlist.id");
      check(
        http.post(
          `${BASE_URL}/api/playlists/${plId}/tracks`,
          JSON.stringify({ tracks: [{ videoId: TEST_VIDEO_ID, title: "Track", artist: "Artist" }] }),
          { headers: jsonHeaders }
        ),
        { "playlist add track 201": (r) => r.status === 201 }
      );
      check(http.get(`${BASE_URL}/api/playlists/${plId}/tracks`, { headers: baseHeaders }), {
        "playlist tracks 200": (r) => r.status === 200,
      });
      check(http.get(`${BASE_URL}/api/playlists/${plId}/public`), {
        "playlist public 200": (r) => r.status === 200,
      });
      check(
        http.del(`${BASE_URL}/api/playlists/${plId}/tracks/${TEST_VIDEO_ID}`, null, {
          headers: baseHeaders,
        }),
        { "playlist del track 200": (r) => r.status === 200 }
      );
      check(http.del(`${BASE_URL}/api/playlists/${plId}`, null, { headers: baseHeaders }), {
        "playlist del 200": (r) => r.status === 200,
      });
    }

    check(
      http.post(`${BASE_URL}/api/telemetry/errors`, telemetryPayload("/smoke"), {
        headers: jsonHeaders,
      }),
      { "telemetry 202": (r) => r.status === 202 }
    );
  });

  sleep(0.5);
}
