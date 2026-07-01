import type { Flag, ModelDecision, TriageDecision } from "./schema";
import { classify as realClassify, type ClassifyFn } from "./classify";
import { guard } from "./guard";
import { costForCall, DEFAULT_MODEL, ESCALATION_MODEL } from "./models";
import {
  compositeConfidence,
  HUMAN_THRESHOLD,
  passesDisagree,
  round2,
  shouldEscalate,
} from "./confidence";
import type { CallMetrics, TriageResult } from "./types";

// Per-message pipeline (PRD): guard → classify → escalation gate → composite
// confidence → emit. Every message is wrapped in try/catch; a failed model
// call is retried once, then emits a fallback decision with needs_human=true.
// One bad message never crashes the batch.

export interface EngineDeps {
  classify: ClassifyFn;
  /** Sink for fallback log lines; defaults to console.warn. Injectable for tests. */
  log?: (line: string) => void;
}

const defaultDeps: EngineDeps = { classify: realClassify };

/** Try a classify call once; on failure retry exactly once, then throw. */
async function classifyWithRetry(
  fn: ClassifyFn,
  message: string,
  modelId: string,
) {
  try {
    return await fn(message, modelId);
  } catch {
    // Retry once (covers a transient failure or a single bad parse).
    return await fn(message, modelId);
  }
}

function metricsFrom(r: {
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}): CallMetrics {
  return {
    model: r.model,
    inputTokens: r.inputTokens,
    outputTokens: r.outputTokens,
    latencyMs: r.latencyMs,
    costUsd: costForCall(r.model, r.inputTokens, r.outputTokens),
  };
}

function union<T>(a: T[], b: T[]): T[] {
  return [...new Set([...a, ...b])];
}

function assemble(
  decision: TriageDecision,
  passes: CallMetrics[],
  escalated: boolean,
  fallback: boolean,
  error?: string,
): TriageResult {
  return {
    decision,
    passes,
    escalated,
    fallback,
    totalInputTokens: passes.reduce((s, p) => s + p.inputTokens, 0),
    totalOutputTokens: passes.reduce((s, p) => s + p.outputTokens, 0),
    totalLatencyMs: passes.reduce((s, p) => s + p.latencyMs, 0),
    totalCostUsd: round6(passes.reduce((s, p) => s + p.costUsd, 0)),
    error,
  };
}

function fallbackDecision(id: string, flags: Flag[], reason: string): TriageDecision {
  return {
    message_id: id,
    category: "other",
    priority: "normal",
    summary: "Could not classify automatically; routed to a human.",
    suggested_actions: ["Manual review required."],
    needs_human: true,
    confidence: 0,
    evidence: [],
    flags: union(flags, []),
    detected_language: "unknown",
    reasoning: `fallback: ${reason}`,
  };
}

export async function runTriage(
  rawMessage: string,
  id: string,
  deps: EngineDeps = defaultDeps,
): Promise<TriageResult> {
  const log = deps.log ?? ((l: string) => console.warn(l));
  const message = rawMessage ?? "";
  const passes: CallMetrics[] = [];

  try {
    const g = guard(message);

    // Empty/garbage: never invent content, emit a fallback straight away.
    if (g.isEmpty) {
      const reason = "empty or garbage message";
      log(`[fallback] ${id}: ${reason}`);
      return assemble(fallbackDecision(id, g.flags, reason), passes, false, true, reason);
    }

    // Pass 1 — cheap classifier.
    const first = await classifyWithRetry(deps.classify, message, DEFAULT_MODEL);
    passes.push(metricsFrom(first));

    let finalDecision: ModelDecision = first.decision;
    let escalated = false;
    let agreed = true;

    // Stage 2 — escalation gate.
    if (shouldEscalate(first.decision, g.flags)) {
      escalated = true;
      const second = await classifyWithRetry(deps.classify, message, ESCALATION_MODEL);
      passes.push(metricsFrom(second));
      agreed = !passesDisagree(first.decision, second.decision);
      finalDecision = second.decision; // trust the stronger model on escalation
    }

    // Union guard-detected flags with the model's.
    const mergedFlags = union(finalDecision.flags, g.flags);

    // Stage 3 — composite confidence.
    const composite = compositeConfidence({
      selfReport: finalDecision.confidence,
      hasEvidence: finalDecision.evidence.length > 0,
      escalated,
      agreed,
      flags: mergedFlags,
    });

    // Disagreement between passes forces a human; so does a low composite.
    const needsHuman =
      finalDecision.needs_human ||
      (escalated && !agreed) ||
      composite < HUMAN_THRESHOLD;

    const decision: TriageDecision = {
      ...finalDecision,
      message_id: id,
      flags: mergedFlags,
      confidence: round2(composite),
      needs_human: needsHuman,
    };

    return assemble(decision, passes, escalated, false);
  } catch (err) {
    // Any unrecovered failure → fallback, never crash the batch.
    const reason = err instanceof Error ? err.message : String(err);
    log(`[fallback] ${id}: ${reason}`);
    const flags = guard(message).flags;
    return assemble(fallbackDecision(id, flags, reason), passes, false, true, reason);
  }
}

function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}
