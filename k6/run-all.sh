#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

BASE_URL="${BASE_URL:-http://localhost:4000}"
WEB_URL="${WEB_URL:-http://localhost:3000}"
SOAK_DURATION="${SOAK_DURATION:-1m}"
RUN_RATE_LIMIT="${RUN_RATE_LIMIT:-0}"

STAMP="$(date +%Y%m%d-%H%M%S)"
REPORT_DIR="$ROOT_DIR/k6/reports"
RAW_DIR="$REPORT_DIR/raw-$STAMP"
mkdir -p "$RAW_DIR"

if ! command -v k6 >/dev/null 2>&1; then
  echo "Error: k6 is not installed or not on PATH." >&2
  exit 1
fi

if ! curl -sf "$BASE_URL/healthz" >/dev/null 2>&1; then
  echo "Error: API is not reachable at $BASE_URL/healthz" >&2
  echo "Start it first with: NODE_ENV=test pnpm dev:api" >&2
  exit 1
fi

SUITES_JSON="[]"
append_suite() {
  local name="$1" status="$2" summary="$3" elapsed="$4" note="$5"
  SUITES_JSON="$(node -e '
    const arr = JSON.parse(process.argv[1]);
    arr.push({
      name: process.argv[2],
      status: process.argv[3],
      summaryFile: process.argv[4],
      elapsedSec: Number(process.argv[5]),
      note: process.argv[6] || "",
    });
    console.log(JSON.stringify(arr));
  ' "$SUITES_JSON" "$name" "$status" "$summary" "$elapsed" "$note")"
}

run_suite() {
  local name="$1" script="$2" extra_env="${3:-}"
  local summary_file="$RAW_DIR/${name}.json"
  local start_ts end_ts elapsed status
  echo ""
  echo "========================================"
  echo "Running suite: $name ($script)"
  echo "========================================"
  start_ts="$(date +%s)"
  set +e
  if [ -n "$extra_env" ]; then
    # shellcheck disable=SC2086
    k6 run $extra_env --summary-export="$summary_file" "$script"
  else
    k6 run --summary-export="$summary_file" "$script"
  fi
  local rc=$?
  set -e
  end_ts="$(date +%s)"
  elapsed=$((end_ts - start_ts))
  status="PASS"
  if [ "$rc" -ne 0 ]; then
    status="FAIL"
  fi
  append_suite "$name" "$status" "$summary_file" "$elapsed" ""
}

run_suite "smoke" "k6/suites/smoke.js"
run_suite "load" "k6/suites/load.js"
run_suite "stress" "k6/suites/stress.js"
run_suite "spike" "k6/suites/spike.js"
run_suite "soak" "k6/suites/soak.js" "-e SOAK_DURATION=$SOAK_DURATION"

if curl -sf "$WEB_URL" >/dev/null 2>&1; then
  run_suite "web" "k6/suites/web.js"
else
  echo "Skipping web suite: $WEB_URL not reachable."
  append_suite "web" "SKIPPED" "" "0" "Frontend not reachable at $WEB_URL"
fi

if [ "$RUN_RATE_LIMIT" = "1" ]; then
  run_suite "rate-limit" "k6/suites/rate-limit.js"
else
  echo "Skipping rate-limit suite (set RUN_RATE_LIMIT=1 against normal pnpm dev:api)."
  append_suite "rate-limit" "SKIPPED" "" "0" "Requires rate-limited API (run with RUN_RATE_LIMIT=1 against normal pnpm dev:api)"
fi

META_FILE="$RAW_DIR/meta.json"
node -e '
  const fs = require("fs");
  const os = require("os");
  const { execSync } = require("child_process");
  const k6Ver = execSync("k6 version").toString().trim();
  fs.writeFileSync(process.argv[1], JSON.stringify({
    timestamp: new Date().toISOString(),
    baseUrl: process.argv[2],
    webUrl: process.argv[3],
    soakDuration: process.argv[4],
    k6Version: k6Ver,
    hostInfo: `${os.platform()} ${os.arch()} (${os.cpus().length} CPUs, ${(os.totalmem() / 1073741824).toFixed(1)} GB RAM)`,
    suites: JSON.parse(process.argv[5]),
  }, null, 2));
' "$META_FILE" "$BASE_URL" "$WEB_URL" "$SOAK_DURATION" "$SUITES_JSON"

REPORT_FILE="$REPORT_DIR/report-$STAMP.md"
node "$ROOT_DIR/k6/lib/generate-report.mjs" "$META_FILE" "$REPORT_FILE"
cp "$REPORT_FILE" "$REPORT_DIR/latest.md"

echo ""
echo "========================================"
echo "Report written to: $REPORT_FILE"
echo "Latest symlink/copy: $REPORT_DIR/latest.md"
echo "========================================"
