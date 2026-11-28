import fs from "node:fs";
import path from "node:path";

const [, , metaPath, outPath] = process.argv;
if (!metaPath || !outPath) {
  console.error("Usage: node generate-report.mjs <meta.json> <output.md>");
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));

const fmtMs = (v) => (typeof v === "number" ? `${v.toFixed(2)}ms` : "—");
const fmtPct = (v) => (typeof v === "number" ? `${(v * 100).toFixed(2)}%` : "—");
const fmtNum = (v) => (typeof v === "number" ? v.toLocaleString("en-US") : "—");
const fmtBytes = (b) => {
  if (typeof b !== "number") return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
};

function collectChecks(group, list = []) {
  if (!group) return list;
  for (const c of Object.values(group.checks || {})) {
    list.push({ name: c.name, passes: c.passes ?? 0, fails: c.fails ?? 0 });
  }
  for (const g of Object.values(group.groups || {})) {
    collectChecks(g, list);
  }
  return list;
}

function summarizeSuite(entry) {
  if (entry.status === "SKIPPED") {
    return { ...entry, reqs: null, rps: null, failRate: null, dur: {}, thresholds: [], checks: [] };
  }
  const raw = fs.existsSync(entry.summaryFile)
    ? JSON.parse(fs.readFileSync(entry.summaryFile, "utf8"))
    : {};
  const m = raw.metrics || {};
  const reqs = m.http_reqs?.count ?? m.http_reqs?.values?.count ?? 0;
  const rps = m.http_reqs?.rate ?? m.http_reqs?.values?.rate ?? 0;
  const failRate = m.http_req_failed?.value ?? m.http_req_failed?.values?.rate ?? 0;
  const dur = m.http_req_duration?.values || m.http_req_duration || {};
  const checkRate = m.checks?.value ?? m.checks?.values?.rate ?? null;
  const dataRx = m.data_received?.count ?? m.data_received?.values?.count ?? null;
  const dataTx = m.data_sent?.count ?? m.data_sent?.values?.count ?? null;

  const thresholds = [];
  for (const [metricName, metricObj] of Object.entries(m)) {
    for (const [expr, res] of Object.entries(metricObj.thresholds || {})) {
      // k6 --summary-export outputs boolean `true` when threshold is crossed (failed)
      const ok = typeof res === "boolean" ? !res : Boolean(res?.ok);
      thresholds.push({ metric: metricName, expr, ok });
    }
  }

  return {
    ...entry,
    reqs,
    rps,
    failRate,
    checkRate,
    dur,
    dataRx,
    dataTx,
    thresholds,
    checks: collectChecks(raw.root_group),
  };
}

const suites = meta.suites.map(summarizeSuite);
const passed = suites.filter((s) => s.status === "PASS").length;
const failed = suites.filter((s) => s.status === "FAIL").length;
const skipped = suites.filter((s) => s.status === "SKIPPED").length;

const lines = [];
lines.push(`# Load Test Report — Music Player`);
lines.push("");
lines.push(`- **Generated:** ${meta.timestamp}`);
lines.push(`- **API URL:** \`${meta.baseUrl}\``);
lines.push(`- **Web URL:** \`${meta.webUrl}\``);
lines.push(`- **k6 Version:** \`${meta.k6Version}\``);
lines.push(`- **Host:** ${meta.hostInfo}`);
lines.push(`- **Soak Duration:** \`${meta.soakDuration}\``);
lines.push(`- **Overall:** **${passed} Passed**, **${failed} Failed**, **${skipped} Skipped**`);
lines.push("");
lines.push(`## Executive Summary`);
lines.push("");
lines.push(
  `| Suite | Status | Requests | Req/s | Failed | Checks | avg | med | p(90) | p(95) | max |`
);
lines.push(`| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |`);

for (const s of suites) {
  if (s.status === "SKIPPED") {
    lines.push(`| **${s.name}** | SKIPPED | — | — | — | — | — | — | — | — | — |`);
    continue;
  }
  const badge = s.status === "PASS" ? "✅ PASS" : "❌ FAIL";
  lines.push(
    `| **${s.name}** | ${badge} | ${fmtNum(s.reqs)} | ${s.rps.toFixed(1)}/s | ${fmtPct(s.failRate)} | ${fmtPct(s.checkRate)} | ${fmtMs(s.dur.avg)} | ${fmtMs(s.dur.med)} | ${fmtMs(s.dur["p(90)"])} | ${fmtMs(s.dur["p(95)"])} | ${fmtMs(s.dur.max)} |`
  );
}

lines.push("");
lines.push(`## Suite Details`);

for (const s of suites) {
  lines.push("");
  lines.push(`### ${s.name} (${s.status})`);
  if (s.note) lines.push(`> ${s.note}`);
  if (s.status === "SKIPPED") continue;

  lines.push(
    `- **Duration:** ${s.elapsedSec}s | **Data Rx:** ${fmtBytes(s.dataRx)} | **Data Tx:** ${fmtBytes(s.dataTx)}`
  );

  if (s.thresholds.length > 0) {
    lines.push(`- **Thresholds:**`);
    for (const t of s.thresholds) {
      lines.push(`  - ${t.ok ? "✅" : "❌"} \`${t.metric}\`: \`${t.expr}\``);
    }
  }

  if (s.checks.length > 0) {
    lines.push(`- **Checks:**`);
    for (const c of s.checks) {
      const icon = c.fails === 0 ? "✅" : "❌";
      lines.push(`  - ${icon} ${c.name}: ${c.passes} passed, ${c.fails} failed`);
    }
  }
}

lines.push("");
lines.push(`## Observations & Next Steps`);
lines.push("");
const highLatency = suites.filter((s) => s.dur?.["p(95)"] > 250);
const failingSuites = suites.filter((s) => s.status === "FAIL");
if (failingSuites.length === 0 && highLatency.length === 0) {
  lines.push(
    `- All executed suites passed within latency and error thresholds. To push further, increase VUs in \`k6/suites/stress.js\` or run a longer \`SOAK_DURATION=30m\` soak test while monitoring \`docker stats mp-postgres mp-redis\`.`
  );
} else {
  if (failingSuites.length > 0) {
    lines.push(
      `- **Failed suites:** ${failingSuites.map((s) => `\`${s.name}\``).join(", ")}. Inspect the threshold/check failures above and check API/Postgres logs.`
    );
  }
  if (highLatency.length > 0) {
    lines.push(
      `- **Elevated p(95) (>250ms):** ${highLatency.map((s) => `\`${s.name}\` (${fmtMs(s.dur["p(95)"])})`).join(", ")}. Check Postgres connection pool saturation, slow queries, or Node.js event loop lag.`
    );
  }
}

fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
