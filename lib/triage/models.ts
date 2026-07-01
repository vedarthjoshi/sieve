// Central model configuration (GEMINI branch). Swapping an exact model string
// is a one-line change here — nothing else in the engine hard-codes an ID.
//
// This branch runs on Google Gemini via @ai-sdk/google instead of Anthropic.
// The pipeline (schema, guard, engine, confidence, batch) is provider-agnostic;
// only this file, classify.ts, prompt.ts, and the env vars differ from main.

// Both tiers are on Gemini's FREE tier so the whole pipeline runs without
// Google billing. gemini-2.5-pro (a stronger escalation) is paid-only — to use
// it, enable billing and set ESCALATION_MODEL = "gemini-2.5-pro" (one line).

/** Cheap/fast default classifier (PRD stage 1). */
export const DEFAULT_MODEL = "gemini-2.5-flash-lite";

/** Higher-capability escalation pass for hard/ambiguous cases (PRD stage 2). */
export const ESCALATION_MODEL = "gemini-2.5-flash";

export type ModelId = typeof DEFAULT_MODEL | typeof ESCALATION_MODEL;

// USD price per 1,000,000 tokens, per model, split by input/output.
// APPROXIMATE paid-tier rates — verify against https://ai.google.dev/pricing
// before trusting the cost dashboard. (Free-tier usage is $0, but we still
// compute a notional cost so the dashboard is meaningful on paid tier.)
export const PRICING: Record<string, { input: number; output: number }> = {
  [DEFAULT_MODEL]: { input: 0.1, output: 0.4 }, // gemini-2.5-flash-lite
  [ESCALATION_MODEL]: { input: 0.3, output: 2.5 }, // gemini-2.5-flash
};

/** Cost in USD for a single call given its token counts. */
export function costForCall(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const rate = PRICING[model];
  if (!rate) return 0;
  return (inputTokens * rate.input + outputTokens * rate.output) / 1_000_000;
}
