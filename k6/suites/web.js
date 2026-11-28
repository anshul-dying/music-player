import http from "k6/http";
import { check, sleep } from "k6";
import { WEB_URL } from "../lib/helpers.js";

export const options = {
  stages: [
    { duration: "15s", target: 20 },
    { duration: "30s", target: 50 },
    { duration: "15s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

export default function () {
  const res = http.get(`${WEB_URL}/`);
  check(res, { "web 200": (r) => r.status === 200 });
  sleep(0.3);
}
