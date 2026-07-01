// Central model configuration (GEMINI branch). Swapping an exact model string
// is a one-line change here — nothing else in the engine hard-codes an ID.
//
// This branch runs on Google Gemini via @ai-sdk/google instead of Anthropic.
// The pipeline (schema, guard, engine, confidence, batch) is provider-agnostic;
// only this file, classify.ts, prompt.ts, and the env vars differ from main.

/** Cheap/fast default classifier (PRD stage 1). */
export const DEFAULT_MODEL = "gemini-2.5-flash";

/** Higher-capability escalation pass for hard/ambiguous cases (PRD stage 2). */
export const ESCALATION_MODEL = "gemini-2.5-pro";

export type ModelId = typeof DEFAULT_MODEL | typeof ESCALATION_MODEL;

// USD price per 1,000,000 tokens, per model, split by input/output.
// APPROXIMATE paid-tier rates — verify against https://ai.google.dev/pricing
// before trusting the cost dashboard. Gemini 2.5 Pro is tiered by context
// length; these use the <=200k-token tier.
export const PRICING: Record<string, { input: number; output: number }> = {
  [DEFAULT_MODEL]: { input: 0.3, output: 2.5 }, // gemini-2.5-flash
  [ESCALATION_MODEL]: { input: 1.25, output: 10 }, // gemini-2.5-pro (<=200k)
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
