#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

BASE_URL="${BASE_URL:-http://localhost:4000}"
WEB_URL="${WEB_URL:-http://localhost:3000}"
SOAK_DURATION="${SOAK_DURATION:-1m}"
RUN_RATE_LIMIT="${RUN_RATE_LIMIT:-0}"
START_SERVERS=0
RESET_DATA=0
QUICK=0
INTERACTIVE=0
AUTO_YES=0
ONLY_LIST=""
SKIP_LIST=""
HAS_FLAGS=0

# Colors (disabled if NO_COLOR is set or stdout is not a TTY)
if [[ -t 1 ]] && [[ -z "${NO_COLOR:-}" ]]; then
  BOLD=$'\033[1m' DIM=$'\033[2m' RED=$'\033[31m' GREEN=$'\033[32m'
  YELLOW=$'\033[33m' BLUE=$'\033[34m' CYAN=$'\033[36m' RESET=$'\033[0m'
else
  BOLD="" DIM="" RED="" GREEN="" YELLOW="" BLUE="" CYAN="" RESET=""
fi

info()    { printf "%s▸%s %s\n" "$CYAN" "$RESET" "$*"; }
success() { printf "%s✔%s %s\n" "$GREEN" "$RESET" "$*"; }
warn()    { printf "%s!%s %s\n" "$YELLOW" "$RESET" "$*"; }
err()     { printf "%s✖%s %s\n" "$RED" "$RESET" "$*" >&2; }
banner()  { printf "\n%s%s══ %s ══%s\n" "$BOLD" "$BLUE" "$*" "$RESET"; }

usage() {
  cat <<EOF
${BOLD}Usage:${RESET} ./k6/run-all.sh [options]

${BOLD}Options:${RESET}
  -i, --interactive  Force interactive menu
  -y, --yes          Skip interactive prompts (non-interactive)
  --only <suites>    Comma-separated suites (smoke,load,stress,spike,soak,web,rate-limit)
  --skip <suites>    Comma-separated suites to skip
  --quick            Shorter soak duration (20s) for fast feedback
  --reset-data       Fresh per-suite TEST_EMAIL so DB writes don't accumulate
  --start-servers    Auto-start API (NODE_ENV=test) and tear it down on exit
  -h, --help         Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -i|--interactive) INTERACTIVE=1; shift ;;
    -y|--yes) AUTO_YES=1; HAS_FLAGS=1; shift ;;
    --only) ONLY_LIST="$2"; HAS_FLAGS=1; shift 2 ;;
    --skip) SKIP_LIST="$2"; HAS_FLAGS=1; shift 2 ;;
    --quick) QUICK=1; SOAK_DURATION="20s"; HAS_FLAGS=1; shift ;;
    --reset-data) RESET_DATA=1; HAS_FLAGS=1; shift ;;
    --start-servers) START_SERVERS=1; HAS_FLAGS=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) err "Unknown option: $1"; usage; exit 1 ;;
  esac
done

command -v k6 >/dev/null 2>&1 || { err "k6 is not installed or not on PATH."; exit 1; }

if [[ "$INTERACTIVE" -eq 1 ]] || { [[ "$HAS_FLAGS" -eq 0 ]] && [[ "$AUTO_YES" -eq 0 ]] && [[ -t 0 ]]; }; then
  banner "Music Player — k6 Load Test Runner"
  api_up=0; web_up=0
  curl -sf "$BASE_URL/healthz" >/dev/null 2>&1 && api_up=1
  curl -sf "$WEB_URL" >/dev/null 2>&1 && web_up=1

  printf "  API (%s): " "$BASE_URL"
  [[ "$api_up" -eq 1 ]] && printf "%s● reachable%s\n" "$GREEN" "$RESET" || printf "%s○ not running%s\n" "$YELLOW" "$RESET"
  printf "  Web (%s): " "$WEB_URL"
  [[ "$web_up" -eq 1 ]] && printf "%s● reachable%s\n" "$GREEN" "$RESET" || printf "%s○ not running%s\n" "$DIM" "$RESET"

  printf "\n%sSelect run profile:%s\n" "$BOLD" "$RESET"
  printf "  %s1)%s Quick isolated run  %s(20s soak, fresh per-suite user — recommended)%s\n" "$CYAN" "$RESET" "$DIM" "$RESET"
  printf "  %s2)%s Full standard run   %s(1m soak, fresh per-suite user)%s\n" "$CYAN" "$RESET" "$DIM" "$RESET"
  printf "  %s3)%s Custom suites       %s(choose specific suites)%s\n" "$CYAN" "$RESET" "$DIM" "$RESET"
  printf "  %s4)%s Rate-limit check    %s(requires normal rate-limited API)%s\n" "$CYAN" "$RESET" "$DIM" "$RESET"
  read -rp "${BOLD}Choice [1]: ${RESET}" choice
  choice="${choice:-1}"

  case "$choice" in
    1) QUICK=1; SOAK_DURATION="20s"; RESET_DATA=1 ;;
    2) RESET_DATA=1 ;;
    3)
      read -rp "Suites to run [smoke,load,stress,spike,soak]: " custom_suites
      ONLY_LIST="${custom_suites:-smoke,load,stress,spike,soak}"
      read -rp "Isolate test user per suite (--reset-data)? [Y/n]: " iso
      [[ ! "$iso" =~ ^[Nn]$ ]] && RESET_DATA=1
      ;;
    4) ONLY_LIST="rate-limit"; RUN_RATE_LIMIT=1 ;;
    *) err "Invalid choice: $choice"; exit 1 ;;
  esac

  if [[ "$api_up" -eq 0 ]] && [[ "$choice" != "4" ]]; then
    read -rp "API is down. Auto-start with NODE_ENV=test pnpm dev:api? [Y/n]: " start_ans
    [[ ! "$start_ans" =~ ^[Nn]$ ]] && START_SERVERS=1
  fi
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
REPORT_DIR="$ROOT_DIR/k6/reports"
RAW_DIR="$REPORT_DIR/raw-$STAMP"
mkdir -p "$RAW_DIR"

API_PID="" SAMPLER_PID=""
RESOURCE_CSV="$RAW_DIR/resources.csv"

cleanup() {
  [[ -n "$SAMPLER_PID" ]] && kill "$SAMPLER_PID" 2>/dev/null || true
  [[ -n "$API_PID" ]] && kill "$API_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

if [[ "$START_SERVERS" -eq 1 ]]; then
  info "Starting API in test mode (${BOLD}NODE_ENV=test pnpm dev:api${RESET})..."
  NODE_ENV=test pnpm dev:api >"$RAW_DIR/api.log" 2>&1 &
  API_PID=$!
  for _ in $(seq 1 30); do
    curl -sf "$BASE_URL/healthz" >/dev/null 2>&1 && break
    sleep 1
  done
fi

if ! curl -sf "$BASE_URL/healthz" >/dev/null 2>&1; then
  err "API not reachable at $BASE_URL/healthz (use --start-servers or run: NODE_ENV=test pnpm dev:api)"
  exit 1
fi
success "API ready at $BASE_URL"

echo "ts,load1,mem_used_mb,node_cpu,node_mb,pg_cpu,pg_mb,redis_mb" > "$RESOURCE_CSV"
(
  while true; do
    ts="$(date +%s)"
    load1="$(awk '{print $1}' /proc/loadavg)"
    mem_used_mb="$(free -m | awk '/Mem:/ {print $3}')"
    read -r node_cpu node_mb < <(ps -eo comm,%cpu,rss --no-headers | awk '$1 ~ /^(node|tsx)$/ {c+=$2; m+=$3} END {printf "%.1f %.0f\n", c, m/1024}')
    read -r pg_cpu pg_mb < <(ps -eo comm,%cpu,rss --no-headers | awk '$1 ~ /^postgres/ {c+=$2; m+=$3} END {printf "%.1f %.0f\n", c, m/1024}')
    redis_mb="$(ps -eo comm,rss --no-headers | awk '$1 ~ /^redis-server/ {m+=$2} END {printf "%.0f", m/1024}')"
    echo "$ts,$load1,$mem_used_mb,$node_cpu,$node_mb,$pg_cpu,$pg_mb,$redis_mb" >> "$RESOURCE_CSV"
    sleep 1
  done
) &
SAMPLER_PID=$!

should_run() {
  local name="$1"
  [[ -n "$ONLY_LIST" ]] && [[ ",$ONLY_LIST," != *",$name,"* ]] && return 1
  [[ -n "$SKIP_LIST" ]] && [[ ",$SKIP_LIST," == *",$name,"* ]] && return 1
  return 0
}

SUITES_JSON="[]"
SUMMARY_LINES=()
HAS_FAILURE=0

append_suite() {
  SUITES_JSON="$(node -e '
    const arr = JSON.parse(process.argv[1]);
    arr.push({
      name: process.argv[2], status: process.argv[3], summaryFile: process.argv[4],
      logFile: process.argv[5], elapsedSec: Number(process.argv[6]), note: process.argv[7] || "",
    });
    console.log(JSON.stringify(arr));
  ' "$SUITES_JSON" "$1" "$2" "$3" "$4" "$5" "$6")"
}

run_suite() {
  local name="$1" script="$2" extra_env="${3:-}"
  if ! should_run "$name"; then
    append_suite "$name" "SKIPPED" "" "" "0" "Filtered by --only / --skip"
    SUMMARY_LINES+=("$(printf "  %sSKIP%s  %-12s %s(filtered)%s" "$DIM" "$RESET" "$name" "$DIM" "$RESET")")
    return
  fi

  local summary_file="$RAW_DIR/${name}.json"
  local log_file="$RAW_DIR/${name}.log"
  local email_env=""
  [[ "$RESET_DATA" -eq 1 ]] && email_env="-e TEST_EMAIL=loadtest-${name}-${STAMP}@example.com"

  banner "Suite: $name ($script)"
  local start_ts end_ts elapsed status rc=0
  start_ts="$(date +%s)"
  set +e
  # shellcheck disable=SC2086
  k6 run $email_env $extra_env --summary-export="$summary_file" "$script" 2>&1 | tee "$log_file"
  rc=${PIPESTATUS[0]}
  set -e
  end_ts="$(date +%s)"
  elapsed=$((end_ts - start_ts))

  if [[ "$rc" -eq 0 ]]; then
    status="PASS"
    success "$name finished in ${elapsed}s"
    SUMMARY_LINES+=("$(printf "  %sPASS%s  %-12s %s(%ds)%s" "$GREEN" "$RESET" "$name" "$DIM" "$elapsed" "$RESET")")
  else
    status="FAIL"
    HAS_FAILURE=1
    err "$name failed in ${elapsed}s"
    SUMMARY_LINES+=("$(printf "  %sFAIL%s  %-12s %s(%ds)%s" "$RED" "$RESET" "$name" "$DIM" "$elapsed" "$RESET")")
  fi
  append_suite "$name" "$status" "$summary_file" "k6/reports/raw-$STAMP/${name}.log" "$elapsed" ""
}

run_suite "smoke" "k6/suites/smoke.js"
run_suite "load" "k6/suites/load.js"
run_suite "stress" "k6/suites/stress.js"
run_suite "spike" "k6/suites/spike.js"
run_suite "soak" "k6/suites/soak.js" "-e SOAK_DURATION=$SOAK_DURATION"

if ! should_run "web"; then
  append_suite "web" "SKIPPED" "" "" "0" "Filtered by --only / --skip"
  SUMMARY_LINES+=("$(printf "  %sSKIP%s  %-12s %s(filtered)%s" "$DIM" "$RESET" "web" "$DIM" "$RESET")")
elif curl -sf "$WEB_URL" >/dev/null 2>&1; then
  run_suite "web" "k6/suites/web.js"
else
  warn "Skipping web suite ($WEB_URL not reachable)"
  append_suite "web" "SKIPPED" "" "" "0" "Frontend not reachable at $WEB_URL"
  SUMMARY_LINES+=("$(printf "  %sSKIP%s  %-12s %s(web down)%s" "$YELLOW" "$RESET" "web" "$DIM" "$RESET")")
fi

if ! should_run "rate-limit"; then
  append_suite "rate-limit" "SKIPPED" "" "" "0" "Filtered by --only / --skip"
  SUMMARY_LINES+=("$(printf "  %sSKIP%s  %-12s %s(filtered)%s" "$DIM" "$RESET" "rate-limit" "$DIM" "$RESET")")
elif [[ "$RUN_RATE_LIMIT" = "1" ]]; then
  run_suite "rate-limit" "k6/suites/rate-limit.js"
else
  warn "Skipping rate-limit suite (set RUN_RATE_LIMIT=1 against normal pnpm dev:api)"
  append_suite "rate-limit" "SKIPPED" "" "" "0" "Requires rate-limited API (RUN_RATE_LIMIT=1)"
  SUMMARY_LINES+=("$(printf "  %sSKIP%s  %-12s %s(rate-limit off)%s" "$YELLOW" "$RESET" "rate-limit" "$DIM" "$RESET")")
fi

META_FILE="$RAW_DIR/meta.json"
PREV_META="$REPORT_DIR/latest-meta.json"
MODE_SUMMARY="soak=${SOAK_DURATION}, quick=${QUICK}, resetData=${RESET_DATA}, startServers=${START_SERVERS}"

node -e '
  const fs = require("fs"); const os = require("os"); const { execSync } = require("child_process");
  fs.writeFileSync(process.argv[1], JSON.stringify({
    timestamp: new Date().toISOString(), baseUrl: process.argv[2], webUrl: process.argv[3],
    modeSummary: process.argv[4], resourceCsv: process.argv[5],
    k6Version: execSync("k6 version").toString().trim(),
    hostInfo: `${os.platform()} ${os.arch()} (${os.cpus().length} CPUs, ${(os.totalmem() / 1073741824).toFixed(1)} GB RAM)`,
    suites: JSON.parse(process.argv[6]),
  }, null, 2));
' "$META_FILE" "$BASE_URL" "$WEB_URL" "$MODE_SUMMARY" "$RESOURCE_CSV" "$SUITES_JSON"

REPORT_FILE="$REPORT_DIR/report-$STAMP.md"
node "$ROOT_DIR/k6/lib/generate-report.mjs" "$META_FILE" "$REPORT_FILE" "$PREV_META"
cp "$REPORT_FILE" "$REPORT_DIR/latest.md"
cp "$META_FILE" "$PREV_META"

banner "Run Summary"
printf "%s\n" "${SUMMARY_LINES[@]}"
printf "\n  %sReport:%s %s\n  %sLatest:%s %s\n\n" "$BOLD" "$RESET" "$REPORT_FILE" "$BOLD" "$RESET" "$REPORT_DIR/latest.md"

exit "$HAS_FAILURE"
