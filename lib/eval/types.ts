import type { Category } from "../triage/schema";

// Shapes returned by the eval harness for the UI to render.

/** Agreement on one field: how often the decision matched the gold label. */
export interface FieldAgreement {
  field: string;
  total: number;
  agreed: number;
  pct: number; // 0..1
}

/** Category confusion matrix: rows = gold, cols = predicted. */
export interface ConfusionMatrix {
  labels: Category[];
  /** matrix[goldIndex][predIndex] = count. */
  matrix: number[][];
}

export interface LatencyStats {
  p50: number;
  p95: number;
}

/**
 * Risk-coverage: does abstention (routing to a human) actually catch the cases
 * the system would have gotten wrong? We want high accuracy on the messages it
 * AUTO-HANDLED, and low accuracy on the ones it ABSTAINED on (proving it
 * abstained on the genuinely hard ones).
 */
export interface RiskCoverage {
  autoHandledCount: number;
  abstainedCount: number;
  abstentionRate: number; // abstained / matched
  /** Category accuracy on auto-handled messages (null if none). */
  autoHandledAccuracy: number | null;
  /** Category accuracy the system WOULD have had on abstained messages (null if none). */
  wouldBeAccuracyOnAbstained: number | null;
}

export interface EvalReport {
  goldCount: number;
  matched: number;
  unmatched: number;
  agreement: {
    category: FieldAgreement;
    priority: FieldAgreement;
    needs_human: FieldAgreement;
  };
  confusion: ConfusionMatrix;
  latency: LatencyStats;
  avgCostUsd: number;
  totalCostUsd: number;
  riskCoverage: RiskCoverage;
}
