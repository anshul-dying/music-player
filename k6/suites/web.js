import http from "k6/http";
import { check, group, sleep } from "k6";
import { TEST_VIDEO_ID, WEB_URL } from "../lib/helpers.js";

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

const ROUTES = [
  { path: "/", weight: 0.25 },
  { path: "/explore", weight: 0.15 },
  { path: "/search", weight: 0.15 },
  { path: "/library", weight: 0.1 },
  { path: "/profile", weight: 0.08 },
  { path: `/watch?v=${TEST_VIDEO_ID}`, weight: 0.07 },
  { path: "/settings", weight: 0.04 },
  { path: "/login", weight: 0.04 },
  { path: "/register", weight: 0.03 },
  { path: "/share/listening", weight: 0.03 },
  { path: "/extension", weight: 0.02 },
  { path: "/legal", weight: 0.02 },
  { path: "/privacy", weight: 0.02 },
];

function pickRoute() {
  let r = Math.random();
  for (const route of ROUTES) {
    r -= route.weight;
    if (r <= 0) return route.path;
  }
  return "/";
}

export default function () {
  const path = pickRoute();
  group(`web ${path}`, () => {
    const res = http.get(`${WEB_URL}${path}`);
    check(res, { [`${path} 200`]: (r) => r.status === 200 });
  });
  sleep(0.3);
}
