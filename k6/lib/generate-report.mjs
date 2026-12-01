import fs from "node:fs";
import {
  fmtBytes,
  fmtDelta,
  fmtMs,
  fmtNum,
  fmtPct,
  loadPreviousSuites,
  parseResources,
  renderResourceSection,
} from "./report-sections.mjs";

const [, , metaPath, outPath, prevMetaPath] = process.argv;
if (!metaPath || !outPath) {
  console.error("Usage: node generate-report.mjs <meta.json> <output.md> [prev-meta.json]");
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
const prevSuites = loadPreviousSuites(prevMetaPath);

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

const lines = [
  "# Load Test Report — Music Player",
  "",
  `- **Generated:** ${meta.timestamp}`,
  `- **API URL:** \`${meta.baseUrl}\``,
  `- **Web URL:** \`${meta.webUrl}\``,
  `- **k6 Version:** \`${meta.k6Version}\``,
  `- **Host:** ${meta.hostInfo}`,
  `- **Mode:** ${meta.modeSummary || "default"}`,
  `- **Overall:** **${passed} Passed**, **${failed} Failed**, **${skipped} Skipped**`,
  "",
  "## Executive Summary",
  "",
  "| Suite | Status | Requests | Req/s | Δ Req/s | Failed | Checks | avg | med | p(95) | Δ p(95) | max |",
  "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];

for (const s of suites) {
  if (s.status === "SKIPPED") {
    lines.push(`| **${s.name}** | SKIPPED | — | — | — | — | — | — | — | — | — | — |`);
    continue;
  }
  const prev = prevSuites.get(s.name);
  const badge = s.status === "PASS" ? "✅ PASS" : "❌ FAIL";
  lines.push(
    `| **${s.name}** | ${badge} | ${fmtNum(s.reqs)} | ${s.rps.toFixed(1)}/s | ${fmtDelta(s.rps, prev?.rps)} | ${fmtPct(s.failRate)} | ${fmtPct(s.checkRate)} | ${fmtMs(s.dur.avg)} | ${fmtMs(s.dur.med)} | ${fmtMs(s.dur["p(95)"])} | ${fmtDelta(s.dur["p(95)"], prev?.p95, true)} | ${fmtMs(s.dur.max)} |`
  );
}

lines.push(...renderResourceSection(parseResources(meta.resourceCsv)));
lines.push("", "## Suite Details");

for (const s of suites) {
  lines.push("", `### ${s.name} (${s.status})`);
  if (s.note) lines.push(`> ${s.note}`);
  if (s.status === "SKIPPED") continue;

  lines.push(
    `- **Duration:** ${s.elapsedSec}s | **Data Rx:** ${fmtBytes(s.dataRx)} | **Data Tx:** ${fmtBytes(s.dataTx)}`
  );
  if (s.logFile) lines.push(`- **Log:** \`${s.logFile}\``);

  if (s.thresholds.length > 0) {
    lines.push("- **Thresholds:**");
    for (const t of s.thresholds) {
      lines.push(`  - ${t.ok ? "✅" : "❌"} \`${t.metric}\`: \`${t.expr}\``);
    }
  }
  if (s.checks.length > 0) {
    lines.push("- **Checks:**");
    for (const c of s.checks) {
      lines.push(`  - ${c.fails === 0 ? "✅" : "❌"} ${c.name}: ${c.passes} passed, ${c.fails} failed`);
    }
  }
}

lines.push("", "## Observations & Next Steps", "");
const highLatency = suites.filter((s) => s.dur?.["p(95)"] > 250);
const failingSuites = suites.filter((s) => s.status === "FAIL");
if (failingSuites.length === 0 && highLatency.length === 0) {
  lines.push(
    "- All executed suites passed within latency and error thresholds. Compare `Δ Req/s` and `Δ p(95)` above against your previous baseline."
  );
} else {
  if (failingSuites.length > 0) {
    lines.push(
      `- **Failed suites:** ${failingSuites.map((s) => `\`${s.name}\``).join(", ")}. Check the per-suite logs and threshold failures above.`
    );
  }
  if (highLatency.length > 0) {
    lines.push(
      `- **Elevated p(95) (>250ms):** ${highLatency.map((s) => `\`${s.name}\` (${fmtMs(s.dur["p(95)"])})`).join(", ")}. Check Postgres connection pool saturation, slow queries, or Node.js event loop lag.`
    );
  }
}

fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
