import type { TriageDecision } from "./schema";

/** A raw customer message as loaded from the input JSON. */
export interface RawMessage {
  /** Optional stable id; the engine assigns `msg-N` when absent. */
  id?: string;
  message: string;
}

/** Token/latency/cost captured for a single model call. */
export interface CallMetrics {
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  costUsd: number;
}

/** A message paired with its triage result — the unit the UI renders. */
export interface TriageItem {
  id: string;
  message: string;
  result: TriageResult;
}

/** The full result for one message: the decision plus everything measured. */
export interface TriageResult {
  decision: TriageDecision;
  /** One entry per model call (classify, and escalation if it ran). */
  passes: CallMetrics[];
  /** True when the escalation (second) pass ran. */
  escalated: boolean;
  /** True when this is a fallback decision (a call failed). */
  fallback: boolean;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalLatencyMs: number;
  totalCostUsd: number;
  /** Populated on fallback: why classification failed. */
  error?: string;
}
