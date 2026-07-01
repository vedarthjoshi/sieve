import type { RawMessage, TriageResult } from "../triage/types";
import type { GoldLabel } from "./labels";
import {
  agreement,
  confusionMatrix,
  costStats,
  latencyStats,
  riskCoverage,
  type Pair,
} from "./metrics";
import type { EvalReport } from "./types";

// Match gold labels to triage results (by exact message text) and compute the
// full metric set. `messages` and `results` are aligned by index (as returned
// by runBatch); gold labels are matched to them by message content.

export function evaluate(
  messages: RawMessage[],
  results: TriageResult[],
  gold: GoldLabel[],
): EvalReport {
  const byMessage = new Map<string, TriageResult>();
  for (let i = 0; i < messages.length; i++) {
    if (results[i]) byMessage.set(messages[i].message, results[i]);
  }

  const pairs: Pair[] = [];
  let unmatched = 0;
  for (const g of gold) {
    const r = byMessage.get(g.message);
    if (!r) {
      unmatched++;
      continue;
    }
    pairs.push({
      pred: {
        category: r.decision.category,
        priority: r.decision.priority,
        needs_human: r.decision.needs_human,
        latencyMs: r.totalLatencyMs,
        costUsd: r.totalCostUsd,
      },
      gold: {
        category: g.category,
        priority: g.priority,
        needs_human: g.needs_human,
      },
    });
  }

  const cost = costStats(pairs);

  return {
    goldCount: gold.length,
    matched: pairs.length,
    unmatched,
    agreement: {
      category: agreement(pairs, "category", (x) => x.category),
      priority: agreement(pairs, "priority", (x) => x.priority),
      needs_human: agreement(pairs, "needs_human", (x) => x.needs_human),
    },
    confusion: confusionMatrix(pairs),
    latency: latencyStats(pairs),
    avgCostUsd: cost.avg,
    totalCostUsd: cost.total,
    riskCoverage: riskCoverage(pairs),
  };
}
