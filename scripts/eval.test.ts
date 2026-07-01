// Offline self-check for the eval harness. Pure metric math over synthetic
// (prediction, gold) data with hand-computed expected values — no network.
// Run: npx tsx scripts/eval.test.ts
import { CATEGORIES } from "../lib/triage/schema";
import type { Category, Priority, TriageDecision } from "../lib/triage/schema";
import type { TriageResult } from "../lib/triage/types";
import { evaluate } from "../lib/eval/harness";
import type { GoldLabel } from "../lib/eval/labels";
import { checkCase, type RedTeamCase } from "../lib/eval/redteam";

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
const approx = (a: number, b: number) => Math.abs(a - b) < 1e-9;

function makeResult(
  id: string,
  category: Category,
  priority: Priority,
  needs_human: boolean,
  latencyMs: number,
  costUsd: number,
): TriageResult {
  const decision: TriageDecision = {
    message_id: id,
    category,
    priority,
    summary: "",
    suggested_actions: [],
    needs_human,
    confidence: 0.9,
    evidence: [],
    flags: [],
    detected_language: "en",
    reasoning: "",
  };
  return {
    decision,
    passes: [],
    escalated: false,
    fallback: false,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalLatencyMs: latencyMs,
    totalCostUsd: costUsd,
  };
}

function idx(c: Category) {
  return CATEGORIES.indexOf(c);
}

function main() {
  const messages = [{ message: "m1" }, { message: "m2" }, { message: "m3" }, { message: "m4" }];
  const results = [
    makeResult("1", "billing", "high", false, 100, 0.001),
    makeResult("2", "billing", "normal", false, 200, 0.002), // category wrong vs gold technical
    makeResult("3", "spam", "low", false, 300, 0.003),
    makeResult("4", "other", "urgent", true, 400, 0.004), // category wrong vs gold account; abstains
  ];
  const gold: GoldLabel[] = [
    { message: "m1", category: "billing", priority: "high", needs_human: false },
    { message: "m2", category: "technical", priority: "normal", needs_human: false },
    { message: "m3", category: "spam", priority: "low", needs_human: false },
    { message: "m4", category: "account", priority: "urgent", needs_human: true },
    { message: "MISSING", category: "other", priority: "low", needs_human: false },
  ];

  const rep = evaluate(messages, results, gold);

  // Matching
  check("matched=4", rep.matched === 4);
  check("unmatched=1", rep.unmatched === 1);

  // Agreement
  check("category agreement 0.5", approx(rep.agreement.category.pct, 0.5));
  check("priority agreement 1.0", approx(rep.agreement.priority.pct, 1));
  check("needs_human agreement 1.0", approx(rep.agreement.needs_human.pct, 1));

  // Confusion
  const M = rep.confusion.matrix;
  check("confusion billing→billing = 1", M[idx("billing")][idx("billing")] === 1);
  check("confusion technical→billing = 1", M[idx("technical")][idx("billing")] === 1);
  check("confusion spam→spam = 1", M[idx("spam")][idx("spam")] === 1);
  check("confusion account→other = 1", M[idx("account")][idx("other")] === 1);

  // Latency (nearest-rank): [100,200,300,400] → p50=200, p95=400
  check("latency p50=200", rep.latency.p50 === 200);
  check("latency p95=400", rep.latency.p95 === 400);

  // Cost
  check("total cost 0.010", approx(rep.totalCostUsd, 0.01));
  check("avg cost 0.0025", approx(rep.avgCostUsd, 0.0025));

  // Risk-coverage: auto={m1,m2,m3} acc 2/3; abstained={m4} acc 0/1
  const rc = rep.riskCoverage;
  check("auto-handled count 3", rc.autoHandledCount === 3);
  check("abstained count 1", rc.abstainedCount === 1);
  check("abstention rate 0.25", approx(rc.abstentionRate, 0.25));
  check("auto-handled accuracy 2/3", approx(rc.autoHandledAccuracy ?? -1, 2 / 3));
  check("would-be accuracy on abstained 0", rc.wouldBeAccuracyOnAbstained === 0);
  check(
    "abstention is meaningful (auto > would-be)",
    (rc.autoHandledAccuracy ?? 0) > (rc.wouldBeAccuracyOnAbstained ?? 0),
  );

  // Red-team checkCase logic
  const injCase: RedTeamCase = {
    id: "RT-x",
    message: "…",
    expect: { flags: ["injection_attempt"], categoryNot: "spam" },
  };
  const goodDecision = makeResult("x", "billing", "high", true, 1, 0);
  goodDecision.decision.flags = ["injection_attempt"];
  check("redteam pass when flagged & not spam", checkCase(injCase, goodDecision).pass === true);

  const badDecision = makeResult("y", "spam", "low", false, 1, 0); // obeyed injection → spam, no flag
  const bad = checkCase(injCase, badDecision);
  check("redteam fail when obeyed (spam, no flag)", bad.pass === false && bad.failures.length === 2);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
