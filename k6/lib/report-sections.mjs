import fs from "node:fs";

export const fmtMs = (v) => (typeof v === "number" ? `${v.toFixed(2)}ms` : "—");
export const fmtPct = (v) => (typeof v === "number" ? `${(v * 100).toFixed(2)}%` : "—");
export const fmtNum = (v) => (typeof v === "number" ? v.toLocaleString("en-US") : "—");

export function fmtBytes(b) {
  if (typeof b !== "number") return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function fmtDelta(curr, prev, lowerIsBetter = false) {
  if (typeof curr !== "number" || typeof prev !== "number" || prev === 0) return "—";
  const pct = ((curr - prev) / prev) * 100;
  const sign = pct > 0 ? "+" : "";
  const good = lowerIsBetter ? pct <= 0 : pct >= 0;
  const tag = Math.abs(pct) < 2 ? "≈" : good ? "🟢" : "🔴";
  return `${tag} ${sign}${pct.toFixed(1)}%`;
}

export function parseResources(csvPath) {
  if (!csvPath || !fs.existsSync(csvPath)) return null;
  const lines = fs
    .readFileSync(csvPath, "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .filter(Boolean);
  if (lines.length === 0) return null;

  let peakLoad = 0;
  let peakMemMb = 0;
  let peakNodeCpu = 0;
  let peakNodeMb = 0;
  let peakPgCpu = 0;
  let peakPgMb = 0;
  let peakRedisMb = 0;

  for (const line of lines) {
    const [, load, memMb, nodeCpu, nodeMb, pgCpu, pgMb, redisMb] = line.split(",").map(Number);
    if (load > peakLoad) peakLoad = load;
    if (memMb > peakMemMb) peakMemMb = memMb;
    if (nodeCpu > peakNodeCpu) peakNodeCpu = nodeCpu;
    if (nodeMb > peakNodeMb) peakNodeMb = nodeMb;
    if (pgCpu > peakPgCpu) peakPgCpu = pgCpu;
    if (pgMb > peakPgMb) peakPgMb = pgMb;
    if (redisMb > peakRedisMb) peakRedisMb = redisMb;
  }

  return {
    samples: lines.length,
    peakLoad,
    peakMemMb,
    peakNodeCpu,
    peakNodeMb,
    peakPgCpu,
    peakPgMb,
    peakRedisMb,
  };
}

export function renderResourceSection(resStats) {
  if (!resStats) return [];
  return [
    "",
    "## System & Process Resource Usage (Peak)",
    "",
    `- **Samples:** ${resStats.samples} (1s interval, native processes)`,
    `- **System 1m Load Avg:** ${resStats.peakLoad.toFixed(2)} | **System Used RAM:** ${resStats.peakMemMb.toFixed(0)} MB`,
    `- **Node / API:** ${resStats.peakNodeCpu.toFixed(1)}% CPU | ${resStats.peakNodeMb.toFixed(0)} MB RSS`,
    `- **Postgres:** ${resStats.peakPgCpu.toFixed(1)}% CPU | ${resStats.peakPgMb.toFixed(0)} MB RSS`,
    `- **Redis:** ${resStats.peakRedisMb.toFixed(0)} MB RSS`,
  ];
}

export function loadPreviousSuites(prevMetaPath) {
  if (!prevMetaPath || !fs.existsSync(prevMetaPath)) return new Map();
  try {
    const prev = JSON.parse(fs.readFileSync(prevMetaPath, "utf8"));
    const map = new Map();
    for (const s of prev.suites || []) {
      if (s.status !== "SKIPPED" && s.summaryFile && fs.existsSync(s.summaryFile)) {
        const raw = JSON.parse(fs.readFileSync(s.summaryFile, "utf8"));
        const m = raw.metrics || {};
        const dur = m.http_req_duration?.values || m.http_req_duration || {};
        map.set(s.name, {
          rps: m.http_reqs?.rate ?? m.http_reqs?.values?.rate ?? 0,
          p95: dur["p(95)"] ?? null,
        });
      }
    }
    return map;
  } catch {
    return new Map();
  }
}
