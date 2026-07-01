import { z } from "zod";

// The output schema, exactly as specified in spec/PRD.md, enforced with Zod.
// The model fills ModelDecisionSchema; we attach message_id ourselves (the
// model never invents the id), producing the full TriageDecision.

export const CATEGORIES = [
  "billing",
  "technical",
  "account",
  "complaint",
  "feature_request",
  "question",
  "spam",
  "other",
] as const;

export const PRIORITIES = ["urgent", "high", "normal", "low"] as const;

export const FLAGS = [
  "injection_attempt",
  "non_english",
  "multi_issue",
  "garbage",
  "out_of_scope",
  "sarcasm",
] as const;

export const CategoryEnum = z.enum(CATEGORIES);
export const PriorityEnum = z.enum(PRIORITIES);
export const FlagEnum = z.enum(FLAGS);

export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Flag = (typeof FLAGS)[number];

/** A single cited fact: which field it supports + the exact quote from the message. */
export const EvidenceSchema = z.object({
  field: z.string().describe("Which output field this span supports."),
  span: z
    .string()
    .describe("An exact, verbatim quote from the customer message."),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

/** What the model is asked to produce (everything except message_id). */
export const ModelDecisionSchema = z.object({
  category: CategoryEnum,
  priority: PriorityEnum,
  summary: z
    .string()
    .describe("One sentence, only facts present in the message."),
  suggested_actions: z.array(z.string()),
  needs_human: z.boolean(),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("Self-reported confidence, 0..1."),
  evidence: z.array(EvidenceSchema),
  flags: z.array(FlagEnum),
  detected_language: z
    .string()
    .describe("BCP-47-ish language code or name, e.g. 'en', 'es'."),
  reasoning: z.string().describe("Brief rationale, for audit."),
});
export type ModelDecision = z.infer<typeof ModelDecisionSchema>;

/** The full emitted decision: model output + the id we assign. */
export const TriageDecisionSchema = ModelDecisionSchema.extend({
  message_id: z.string(),
});
export type TriageDecision = z.infer<typeof TriageDecisionSchema>;
