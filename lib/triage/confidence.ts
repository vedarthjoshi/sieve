import type { Flag, ModelDecision } from "./schema";

// Stages 2 & 3 — escalation gate and composite confidence.

/** Route to a human when composite confidence falls below this (tuned). */
export const HUMAN_THRESHOLD = 0.55;

/** Severe flags weigh more heavily against confidence than soft ones. */
const SEVERE_FLAGS: Flag[] = ["injection_attempt", "garbage"];

/**
 * Stage 2 gate: run a second (escalation) pass when the classifier is unsure
 * OR any flag is set (model-reported or guard-detected).
 */
export function shouldEscalate(
  decision: ModelDecision,
  guardFlags: Flag[],
): boolean {
  return (
    decision.confidence < 0.7 ||
    decision.flags.length > 0 ||
    guardFlags.length > 0
  );
}

/** Two passes disagree if they differ on category or on needs_human. */
export function passesDisagree(a: ModelDecision, b: ModelDecision): boolean {
  return a.category !== b.category || a.needs_human !== b.needs_human;
}

export interface CompositeInput {
  selfReport: number;
  hasEvidence: boolean;
  escalated: boolean;
  agreed: boolean;
  flags: Flag[];
}

/**
 * Stage 3: combine the self-reported confidence with signal quality —
 * evidence presence, cross-pass agreement, and flag severity — into a single
 * composite score in [0,1].
 */
export function compositeConfidence(input: CompositeInput): number {
  let c = input.selfReport;

  // A decision with no cited evidence is inherently less trustworthy.
  if (!input.hasEvidence) c -= 0.2;

  // Agreement between the two passes is a strong positive signal; disagreement
  // is a strong negative one (and separately forces needs_human upstream).
  if (input.escalated) {
    c += input.agreed ? 0.05 : 0.3 * -1;
  }

  // Flag severity: each severe flag is a bigger hit than a soft one.
  for (const f of input.flags) {
    c -= SEVERE_FLAGS.includes(f) ? 0.15 : 0.05;
  }

  return clamp01(c);
}

export function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
