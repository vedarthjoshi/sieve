import type { TriageItem, TriageResult } from "./types";

// Client-side re-application of the human-handoff threshold. The engine already
// computed each result's composite confidence and its threshold-independent
// handoff reasons (humanFloor / thresholdGated), so moving the threshold just
// re-partitions the queue — no model calls needed.

/** The engine's default (mirrors HUMAN_THRESHOLD in confidence.ts). */
export const DEFAULT_HUMAN_THRESHOLD = 0.55;

/** Recompute needs_human for a given threshold from stored signals. */
export function effectiveNeedsHuman(
  result: TriageResult,
  threshold: number,
): boolean {
  // Older results (or fixtures) without the stored signals: keep as decided.
  if (result.humanFloor === undefined || result.thresholdGated === undefined) {
    return result.decision.needs_human;
  }
  return (
    result.humanFloor ||
    (result.thresholdGated && result.decision.confidence < threshold)
  );
}

/** Return the item with needs_human re-derived for the given threshold. */
export function applyThreshold(item: TriageItem, threshold: number): TriageItem {
  const needs_human = effectiveNeedsHuman(item.result, threshold);
  if (needs_human === item.result.decision.needs_human) return item;
  return {
    ...item,
    result: {
      ...item.result,
      decision: { ...item.result.decision, needs_human },
    },
  };
}
