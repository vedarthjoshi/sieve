// Live eval: run the batch, score it against gold labels, print all metrics.
// Run: npx tsx scripts/run-eval.ts
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { runBatch } from "../lib/triage/batch";
import { evaluate } from "../lib/eval/harness";
import { parseGoldLabels } from "../lib/eval/labels";
import type { RawMessage } from "../lib/triage/types";

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

async function main() {
  const messages = JSON.parse(
    readFileSync("data/sample-messages.json", "utf8"),
  ) as RawMessage[];
  const gold = parseGoldLabels(readFileSync("data/sample-gold.json", "utf8"));

  console.log(`Running ${messages.length} messages, scoring vs ${gold.length} gold labels...\n`);
  const results = await runBatch(messages);
  const r = evaluate(messages, results, gold);

  console.log(`matched ${r.matched}/${r.goldCount}  (unmatched ${r.unmatched})\n`);
  console.log("Agreement");
  console.log(`  category    ${pct(r.agreement.category.pct)}  (${r.agreement.category.agreed}/${r.agreement.category.total})`);
  console.log(`  priority    ${pct(r.agreement.priority.pct)}  (${r.agreement.priority.agreed}/${r.agreement.priority.total})`);
  console.log(`  needs_human ${pct(r.agreement.needs_human.pct)}  (${r.agreement.needs_human.agreed}/${r.agreement.needs_human.total})`);

  console.log("\nConfusion matrix (rows=gold, cols=pred)");
  const L = r.confusion.labels.map((c) => c.slice(0, 4));
  console.log("        " + L.map((c) => c.padStart(5)).join(""));
  r.confusion.matrix.forEach((row, i) => {
    if (row.some((v) => v > 0)) {
      console.log(L[i].padEnd(8) + row.map((v) => String(v).padStart(5)).join(""));
    }
  });

  console.log(`\nLatency  p50 ${r.latency.p50}ms  p95 ${r.latency.p95}ms`);
  console.log(`Cost     avg $${r.avgCostUsd.toFixed(6)}  total $${r.totalCostUsd.toFixed(6)}`);

  const rc = r.riskCoverage;
  console.log("\nRisk-coverage");
  console.log(`  auto-handled ${rc.autoHandledCount}  abstained ${rc.abstainedCount}  abstention ${pct(rc.abstentionRate)}`);
  console.log(`  accuracy on AUTO-HANDLED : ${rc.autoHandledAccuracy === null ? "n/a" : pct(rc.autoHandledAccuracy)}`);
  console.log(`  would-be acc on ABSTAINED: ${rc.wouldBeAccuracyOnAbstained === null ? "n/a" : pct(rc.wouldBeAccuracyOnAbstained)}`);
  console.log(`  (abstention is meaningful when auto-handled >> would-be-on-abstained)`);
}

main().catch((e) => {
  console.error("EVAL FAILED:", e);
  process.exit(1);
});
