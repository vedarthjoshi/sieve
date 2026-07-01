// Central model configuration. Swapping an exact model string is a one-line
// change here — nothing else in the engine hard-codes an ID.
//
// Both IDs verified against the Anthropic model catalog (2026-07):
//   - claude-haiku-4-5-20251001  → Haiku 4.5, active   ($1 / $5 per 1M tokens)
//   - claude-sonnet-4-6          → Sonnet 4.6, active   ($3 / $15 per 1M tokens)

/** Cheap/fast default classifier (PRD stage 1). */
export const DEFAULT_MODEL = "claude-haiku-4-5-20251001";

/** Higher-capability escalation pass for hard/ambiguous cases (PRD stage 2). */
export const ESCALATION_MODEL = "claude-sonnet-4-6";

export type ModelId = typeof DEFAULT_MODEL | typeof ESCALATION_MODEL;

/** USD price per 1,000,000 tokens, per model, split by input/output. */
export const PRICING: Record<string, { input: number; output: number }> = {
  [DEFAULT_MODEL]: { input: 1, output: 5 },
  [ESCALATION_MODEL]: { input: 3, output: 15 },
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
