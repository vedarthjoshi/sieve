// Offline self-check for the UI's pure helpers: evidence highlighting and
// dashboard stats. No network. Run: npx tsx scripts/ui.test.ts
import { toSegments, highlightRanges } from "../lib/triage/evidence";
import { computeStats, bucketIndex } from "../lib/triage/stats";
import type { Evidence, Category, Priority, TriageDecision } from "../lib/triage/schema";
import type { TriageResult } from "../lib/triage/types";

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean) {
  if (cond) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}`);
  }
}

function ev(...spans: string[]): Evidence[] {
  return spans.map((span) => ({ field: "x", span }));
}

function result(
  category: Category,
  priority: Priority,
  needs_human: boolean,
  confidence: number,
  flags: TriageDecision["flags"],
  escalated: boolean,
  fallback: boolean,
  latencyMs: number,
  costUsd: number,
): TriageResult {
  return {
    decision: {
      message_id: "x",
      category,
      priority,
      summary: "",
      suggested_actions: [],
      needs_human,
      confidence,
      evidence: [],
      flags,
      detected_language: "en",
      reasoning: "",
    },
    passes: [],
    escalated,
    fallback,
    totalInputTokens: 10,
    totalOutputTokens: 5,
    totalLatencyMs: latencyMs,
    totalCostUsd: costUsd,
  };
}

function main() {
  // --- evidence highlighting ---
  const text = "I was charged $29 on June 3rd, please refund.";

  const segs = toSegments(text, ev("charged $29", "refund"));
  check("segments reconstruct text", segs.map((s) => s.text).join("") === text);
  check("has a highlighted 'charged $29'", segs.some((s) => s.highlighted && s.text === "charged $29"));
  check("has a highlighted 'refund'", segs.some((s) => s.highlighted && s.text === "refund"));

  // duplicate + overlapping spans merge to non-overlapping ranges
  const ranges = highlightRanges(text, ["charged $29", "charged", "charged $29"]);
  check("overlapping spans merge to 1 range", ranges.length === 1);

  // span not present → single plain segment
  const none = toSegments(text, ev("not in the text"));
  check("no-match → one plain segment", none.length === 1 && none[0].highlighted === false);

  // empty evidence → plain
  const empty = toSegments(text, []);
  check("empty evidence → plain", empty.length === 1 && empty[0].highlighted === false);

  // --- bucket index ---
  check("bucket 0.0 → 0", bucketIndex(0) === 0);
  check("bucket 0.5 → 2", bucketIndex(0.5) === 2);
  check("bucket 0.85 → 4", bucketIndex(0.85) === 4);
  check("bucket 1.0 → 4", bucketIndex(1) === 4);

  // --- dashboard stats ---
  const results = [
    result("billing", "high", false, 0.9, [], false, false, 100, 0.001),
    result("spam", "low", false, 0.95, [], false, false, 200, 0.002),
    result("billing", "high", true, 0.7, ["injection_attempt"], true, false, 300, 0.003),
    result("other", "normal", true, 0, ["garbage"], false, true, 0, 0), // fallback
  ];
  const s = computeStats(results);
  check("total 4", s.total === 4);
  check("autoHandled 2", s.autoHandled === 2);
  check("needsReview 2", s.needsReview === 2);
  check("autoHandledPct 0.5", Math.abs(s.autoHandledPct - 0.5) < 1e-9);
  check("secondPass 1", s.secondPass === 1);
  check("injectionsCaught 1", s.injectionsCaught === 1);
  check("fallbacks 1", s.fallbacks === 1);
  check("avgLatency 150", s.avgLatencyMs === 150);
  check("totalCost 0.006", Math.abs(s.totalCostUsd - 0.006) < 1e-9);
  check("confidence buckets", s.confidenceBuckets[0] === 1 && s.confidenceBuckets[3] === 1 && s.confidenceBuckets[4] === 2);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
