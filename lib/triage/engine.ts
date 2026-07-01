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
  /** Delay between transient retries; injectable so tests don't actually wait. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultDeps: EngineDeps = { classify: realClassify };

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Longest retry-after we'll honor inline before giving up to a fallback. */
const MAX_RETRY_WAIT_MS = 15_000;

/**
 * A hard quota / billing exhaustion (daily free-tier cap hit, or prepay credits
 * depleted). Retrying cannot recover this today, so we fail fast instead of
 * burning minutes on backoff — and log it distinctly so the terminal names
 * Gemini as the cause.
 */
function isQuotaExhausted(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /exceeded your current quota|prepayment credits are depleted|prepay|RESOURCE_EXHAUSTED|check your plan and billing/i.test(
    msg,
  );
}

/** A transient API failure worth retrying (overload / rate limit / 5xx). */
function isTransient(err: unknown): boolean {
  const e = err as { isRetryable?: boolean; statusCode?: number } | null;
  if (!e) return false;
  if (e.isRetryable === true) return true;
  const c = e.statusCode;
  return c === 429 || c === 500 || c === 502 || c === 503 || c === 529;
}

/** Parse a retry-after header (seconds) off an API error, if present. */
function retryAfterMs(err: unknown): number | null {
  const e = err as { responseHeaders?: Record<string, string> } | null;
  const ra = e?.responseHeaders?.["retry-after"];
  if (!ra) return null;
  const secs = Number(ra);
  return Number.isFinite(secs) ? secs * 1000 : null;
}

/**
 * Run a classify call with resilient retries:
 *  - a transient API error (overload / 429 / 5xx) is retried up to twice with
 *    exponential backoff, honoring the API's retry-after when present (bounded);
 *  - a one-off non-transient error (e.g. a bad parse) is retried once;
 *  - anything else throws so the caller emits a fallback.
 */
async function classifyWithRetry(
  fn: ClassifyFn,
  message: string,
  modelId: string,
  sleep: (ms: number) => Promise<void>,
) {
  let lastErr: unknown;
  let transientTries = 0;
  let plainRetried = false;
  for (;;) {
    try {
      return await fn(message, modelId);
    } catch (err) {
      lastErr = err;
      // A daily-quota / depleted-credits error will not recover on retry —
      // stop immediately so the batch fails fast instead of stalling for minutes.
      if (isQuotaExhausted(err)) throw lastErr;
      if (isTransient(err)) {
        const wait =
          retryAfterMs(err) ?? Math.min(8000, 1000 * 2 ** transientTries);
        if (transientTries < 2 && wait <= MAX_RETRY_WAIT_MS) {
          transientTries++;
          await sleep(wait);
          continue;
        }
      } else if (!plainRetried) {
        plainRetried = true;
        continue;
      }
      throw lastErr;
    }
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
  gating?: { humanFloor: boolean; thresholdGated: boolean },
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
    // A fallback always goes to a human and isn't threshold-gated.
    humanFloor: gating?.humanFloor ?? fallback,
    thresholdGated: gating?.thresholdGated ?? false,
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
  const sleep = deps.sleep ?? realSleep;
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
    const first = await classifyWithRetry(deps.classify, message, DEFAULT_MODEL, sleep);
    passes.push(metricsFrom(first));

    let finalDecision: ModelDecision = first.decision;
    let escalated = false;
    let agreed = true;

    // Stage 2 — escalation gate.
    if (shouldEscalate(first.decision, g.flags)) {
      escalated = true;
      const second = await classifyWithRetry(deps.classify, message, ESCALATION_MODEL, sleep);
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

    // Garbage with nothing to cite is a deliberate auto-close ("no actionable
    // content"), not an unsure classification — a low composite there is
    // expected and shouldn't drag it back to a human. Genuine uncertainty
    // (the passes disagreeing) still routes to a human.
    const garbageAutoClose =
      mergedFlags.includes("garbage") &&
      finalDecision.evidence.length === 0 &&
      !finalDecision.needs_human;

    // Reasons a ticket goes to a human regardless of the confidence threshold.
    const humanFloor = finalDecision.needs_human || (escalated && !agreed);

    // Disagreement between passes forces a human; so does a low composite,
    // except for a clean garbage auto-close.
    const needsHuman =
      humanFloor || (!garbageAutoClose && composite < HUMAN_THRESHOLD);

    const decision: TriageDecision = {
      ...finalDecision,
      message_id: id,
      flags: mergedFlags,
      confidence: round2(composite),
      needs_human: needsHuman,
    };

    return assemble(decision, passes, escalated, false, undefined, {
      humanFloor,
      thresholdGated: !garbageAutoClose,
    });
  } catch (err) {
    // Any unrecovered failure → fallback, never crash the batch.
    const reason = err instanceof Error ? err.message : String(err);
    if (isQuotaExhausted(err)) {
      // Loud, unmistakable line so you can tell at a glance it's Gemini billing,
      // not a bug in the pipeline.
      log(
        `[GEMINI QUOTA] ${id}: Gemini API rejected the call — quota exhausted or prepay credits depleted. ` +
          `Add/refresh billing at https://ai.studio/projects (or wait for the daily free-tier reset). Failing fast; no retries.`,
      );
    } else {
      log(`[fallback] ${id}: ${reason}`);
    }
    const flags = guard(message).flags;
    return assemble(fallbackDecision(id, flags, reason), passes, false, true, reason);
  }
}

function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}
