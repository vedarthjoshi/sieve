import { CATEGORIES, type Category } from "../triage/schema";
import type {
  ConfusionMatrix,
  FieldAgreement,
  LatencyStats,
  RiskCoverage,
} from "./types";

// Pure metric functions over aligned (prediction, gold) pairs. No I/O, no model
// calls — fully unit-testable with synthetic data.

export interface Pred {
  category: Category;
  priority: string;
  needs_human: boolean;
  latencyMs: number;
  costUsd: number;
}

export interface Gold {
  category: Category;
  priority: string;
  needs_human: boolean;
}

export interface Pair {
  pred: Pred;
  gold: Gold;
}

export function agreement<T>(
  pairs: Pair[],
  field: string,
  get: (p: Pred | Gold) => T,
): FieldAgreement {
  const total = pairs.length;
  let agreed = 0;
  for (const { pred, gold } of pairs) {
    if (get(pred) === get(gold)) agreed++;
  }
  return { field, total, agreed, pct: total === 0 ? 0 : agreed / total };
}

export function confusionMatrix(pairs: Pair[]): ConfusionMatrix {
  const labels = [...CATEGORIES];
  const index = new Map(labels.map((c, i) => [c, i]));
  const matrix = labels.map(() => labels.map(() => 0));
  for (const { pred, gold } of pairs) {
    const g = index.get(gold.category);
    const p = index.get(pred.category);
    if (g !== undefined && p !== undefined) matrix[g][p]++;
  }
  return { labels, matrix };
}

/** Nearest-rank percentile (p in 0..100). */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  const idx = Math.min(sorted.length - 1, Math.max(0, rank - 1));
  return sorted[idx];
}

export function latencyStats(pairs: Pair[]): LatencyStats {
  const values = pairs.map((x) => x.pred.latencyMs);
  return { p50: percentile(values, 50), p95: percentile(values, 95) };
}

export function costStats(pairs: Pair[]): { total: number; avg: number } {
  const total = pairs.reduce((s, x) => s + x.pred.costUsd, 0);
  return { total, avg: pairs.length === 0 ? 0 : total / pairs.length };
}

function categoryAccuracy(pairs: Pair[]): number | null {
  if (pairs.length === 0) return null;
  const correct = pairs.filter((x) => x.pred.category === x.gold.category).length;
  return correct / pairs.length;
}

export function riskCoverage(pairs: Pair[]): RiskCoverage {
  // "Abstained" = the system routed the message to a human (needs_human=true).
  const auto = pairs.filter((x) => !x.pred.needs_human);
  const abstained = pairs.filter((x) => x.pred.needs_human);
  return {
    autoHandledCount: auto.length,
    abstainedCount: abstained.length,
    abstentionRate: pairs.length === 0 ? 0 : abstained.length / pairs.length,
    autoHandledAccuracy: categoryAccuracy(auto),
    wouldBeAccuracyOnAbstained: categoryAccuracy(abstained),
  };
}
