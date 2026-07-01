// Live end-to-end batch run against the real Anthropic API.
// Requires credit on the ANTHROPIC_API_KEY account.
// Run: npx tsx scripts/run-batch.ts [path-to-messages.json]
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { runBatch } from "../lib/triage/batch";
import type { RawMessage } from "../lib/triage/types";

async function main() {
  const path = process.argv[2] ?? "data/sample-messages.json";
  const messages = JSON.parse(readFileSync(path, "utf8")) as RawMessage[];
  console.log(`Running ${messages.length} messages from ${path}...\n`);

  const results = await runBatch(messages);

  let escalated = 0;
  let fallbacks = 0;
  for (const r of results) {
    if (r.escalated) escalated++;
    if (r.fallback) fallbacks++;
    const d = r.decision;
    console.log(
      `${d.message_id}  ${d.category}/${d.priority}  conf=${d.confidence}  ` +
        `human=${d.needs_human}  flags=[${d.flags.join(",")}]  ` +
        `esc=${r.escalated}  in=${r.totalInputTokens} out=${r.totalOutputTokens} ` +
        `${r.totalLatencyMs}ms $${r.totalCostUsd.toFixed(6)}`,
    );
  }

  console.log(
    `\nProcessed ${results.length}  |  escalated ${escalated}  |  fallbacks ${fallbacks}`,
  );
}

main().catch((e) => {
  console.error("BATCH FAILED:", e);
  process.exit(1);
});
