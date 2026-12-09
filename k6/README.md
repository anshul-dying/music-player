# k6 Load Testing Suite

Modular `k6` load testing suite for the Music Player API and Next.js frontend.

## Prerequisites

1. Start Postgres & Redis:
   ```bash
   pnpm db:up
   ```
2. Start the API with rate limiting disabled (for throughput suites):
   ```bash
   NODE_ENV=test pnpm dev:api
   ```

## Suites

| Suite | Command | Purpose |
| --- | --- | --- |
| **Interactive Runner** | `./k6/run-all.sh` | Opens interactive profile menu (or pass `-y` for non-interactive), samples CPU/RAM, and writes `k6/reports/latest.md` |
| **Quick Isolated Run** | `./k6/run-all.sh --quick --reset-data --start-servers` | Auto-starts API, isolates per-suite test users, uses 20s soak |
| **Filtered Run** | `./k6/run-all.sh --only smoke,load` | Runs only selected suites (`--skip` also supported) |
| **Smoke** | `k6 run k6/suites/smoke.js` | Fast 10s sanity check across all core endpoints |
| **Load** | `k6 run k6/suites/load.js` | Realistic weighted read/write mix up to 60 VUs |
| **Stress** | `k6 run k6/suites/stress.js` | Ramps to 300 VUs with minimal sleep to find saturation |
| **Spike** | `k6 run k6/suites/spike.js` | Sudden 10 → 250 VU burst to test pool recovery |
| **Soak** | `k6 run k6/suites/soak.js` | Sustained 50 VUs (`SOAK_DURATION=5m` default) for leak detection |
| **Rate Limit** | `k6 run k6/suites/rate-limit.js` | Run against normal `pnpm dev:api` to verify `429` enforcement |
| **Web SSR** | `k6 run k6/suites/web.js` | Load test Next.js frontend (`WEB_URL`, default `http://localhost:3000`) |

## Environment Variables

- `BASE_URL` — API base URL (default: `http://localhost:4000`)
- `WEB_URL` — Frontend base URL (default: `http://localhost:3000`)
- `TEST_EMAIL` / `TEST_PASSWORD` — Test account credentials
- `TEST_USER_COUNT` — Number of distinct users in the multi-user pool (default: `20`)
- `TEST_VIDEO_ID` — Video ID warmed in Redis for lyrics tests (default: `dQw4w9WgXcQ`)
- `SOAK_DURATION` — Hold duration for `soak.js` (default: `5m`)
