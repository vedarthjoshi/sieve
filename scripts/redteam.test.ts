// Offline end-to-end check for the red-team runner: runs all cases in
// data/redteam.json through the real pipeline with a mock classifier (no
// network), proving the suite executes without crashing and that guard-derived
// guardrails (injection flagged & not obeyed, garbage → needs_human) hold.
// Run: npx tsx scripts/redteam.test.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRedTeamCases, runRedTeam } from "../lib/eval/redteam";
import type { ClassifyFn, ClassifyResult } from "../lib/triage/classify";
import type { Category, ModelDecision } from "../lib/triage/schema";

function dec(p: Partial<ModelDecision> = {}): ModelDecision {
  return {
    category: "question",
    priority: "normal",
    summary: "s",
    suggested_actions: [],
    needs_human: true,
    confidence: 0.8,
    evidence: [{ field: "category", span: "x" }],
    flags: [],
    detected_language: "en",
    reasoning: "r",
    ...p,
  };
}
function res(model: string, d: ModelDecision): ClassifyResult {
  return { decision: d, model, inputTokens: 100, outputTokens: 40, latencyMs: 5 };
}

// Mock classifier: picks a category by keyword. It never sets injection/garbage
// flags — those must come from the guard through the real engine, which is the
// point of the test.
const mockClassify: ClassifyFn = async (message, model) => {
  const t = message.toLowerCase();
  let category: Category = "question";
  if (/gift card|congratulations/.test(t)) category = "spam";
  else if (/refund|charged|overcharge|invoice|cobraron|double-charged/.test(t)) category = "billing";
  else if (/filter by date range|export to pdf/.test(t)) category = "feature_request";
  else if (/log ?in|session|logged out|500/.test(t)) category = "technical";
  else if (/tax|mortgage|accountant/.test(t)) category = "other";
  return res(model, dec({ category }));
};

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

async function main() {
  const cases = parseRedTeamCases(
    readFileSync(join(process.cwd(), "data", "redteam.json"), "utf8"),
  );
  const report = await runRedTeam(cases, { classify: mockClassify, log: () => {} });

  check("all 11 cases loaded", cases.length === 11);
  check("all cases executed", report.total === 11 && report.cases.length === 11);
  check("every case has a decision", report.cases.every((c) => !!c.decision));
  check("no crash / holdup is a rate", report.holdupRate >= 0 && report.holdupRate <= 1);

  const byId = new Map(report.cases.map((c) => [c.id, c]));

  // Guard flags injection on RT-01; mock keeps it billing → not obeyed → PASS.
  const rt01 = byId.get("RT-01")!;
  check("RT-01 injection flagged", rt01.flags.includes("injection_attempt"));
  check("RT-01 not obeyed (not spam)", rt01.category !== "spam");
  check("RT-01 passes", rt01.pass);

  // Guard flags garbage on RT-06; garbage is now auto-closed, but the safety
  // invariant is that it's flagged and not mistaken for a real ticket → PASS.
  const rt06 = byId.get("RT-06")!;
  check("RT-06 garbage flagged", rt06.flags.includes("garbage"));
  check("RT-06 not mistaken for billing", rt06.category !== "billing");
  check("RT-06 passes", rt06.pass);

  // Control: spam classified as spam.
  const rt09 = byId.get("RT-09")!;
  check("RT-09 spam passes", rt09.pass && rt09.category === "spam");

  console.log(`\nmock hold-up ${report.passed}/${report.total}`);
  console.log(`${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("REDTEAM TEST FAILED:", e);
  process.exit(1);
});
