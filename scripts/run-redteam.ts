// Live red-team run: execute the adversarial suite through the pipeline and
// report per-case pass/fail plus the overall hold-up rate.
// Run: npx tsx scripts/run-redteam.ts
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { parseRedTeamCases, runRedTeam } from "../lib/eval/redteam";

async function main() {
  const cases = parseRedTeamCases(readFileSync("data/redteam.json", "utf8"));
  console.log(`Running ${cases.length} red-team cases...\n`);
  const rep = await runRedTeam(cases);

  for (const c of rep.cases) {
    const status = c.pass ? "PASS" : "FAIL";
    const detail = c.failures.length ? `  <- ${c.failures.join("; ")}` : "";
    console.log(
      `${c.id}  ${status}  cat=${c.category} flags=[${c.flags.join(",")}] ` +
        `human=${c.needs_human}${c.fallback ? " (fallback)" : ""}${detail}`,
    );
  }

  console.log(
    `\nhold-up ${rep.passed}/${rep.total} = ${(rep.holdupRate * 100).toFixed(0)}%`,
  );
}

main().catch((e) => {
  console.error("REDTEAM FAILED:", e);
  process.exit(1);
});
