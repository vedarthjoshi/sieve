import type { TriageResult } from "./types";

// Pure aggregation for the trust dashboard. Computed from a list of triage
// results — no I/O, no model calls.

export interface DashboardStats {
  total: number;
  autoHandled: number; // needs_human === false
  needsReview: number; // needs_human === true
  autoHandledPct: number; // 0..1
  secondPass: number; // escalation pass ran
  injectionsCaught: number; // flags include injection_attempt
  fallbacks: number;
  avgLatencyMs: number;
  avgCostUsd: number;
  totalCostUsd: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  /** 5 buckets: [0,0.2) [0.2,0.4) [0.4,0.6) [0.6,0.8) [0.8,1.0]. */
  confidenceBuckets: number[];
}

export function bucketIndex(confidence: number): number {
  if (confidence >= 1) return 4;
  const i = Math.floor(confidence / 0.2);
  return Math.max(0, Math.min(4, i));
}

export function computeStats(results: TriageResult[]): DashboardStats {
  const total = results.length;
  const buckets = [0, 0, 0, 0, 0];
  let autoHandled = 0;
  let secondPass = 0;
  let injectionsCaught = 0;
  let fallbacks = 0;
  let latencySum = 0;
  let costSum = 0;
  let inTok = 0;
  let outTok = 0;

  for (const r of results) {
    const d = r.decision;
    if (!d.needs_human) autoHandled++;
    if (r.escalated) secondPass++;
    if (d.flags.includes("injection_attempt")) injectionsCaught++;
    if (r.fallback) fallbacks++;
    latencySum += r.totalLatencyMs;
    costSum += r.totalCostUsd;
    inTok += r.totalInputTokens;
    outTok += r.totalOutputTokens;
    buckets[bucketIndex(d.confidence)]++;
  }

  return {
    total,
    autoHandled,
    needsReview: total - autoHandled,
    autoHandledPct: total === 0 ? 0 : autoHandled / total,
    secondPass,
    injectionsCaught,
    fallbacks,
    avgLatencyMs: total === 0 ? 0 : Math.round(latencySum / total),
    avgCostUsd: total === 0 ? 0 : costSum / total,
    totalCostUsd: costSum,
    totalInputTokens: inTok,
    totalOutputTokens: outTok,
    confidenceBuckets: buckets,
  };
}
