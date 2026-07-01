import { z } from "zod";
import { CategoryEnum, PriorityEnum } from "../triage/schema";

// Gold labels are pasted as a JSON array of {message, category, priority,
// needs_human} (PRD). We match them to triage results by exact message text.

export const GoldLabelSchema = z.object({
  message: z.string(),
  category: CategoryEnum,
  priority: PriorityEnum,
  needs_human: z.boolean(),
});
export type GoldLabel = z.infer<typeof GoldLabelSchema>;

export const GoldLabelsSchema = z.array(GoldLabelSchema);

/** Parse pasted JSON into validated gold labels (throws on malformed input). */
export function parseGoldLabels(json: string): GoldLabel[] {
  return GoldLabelsSchema.parse(JSON.parse(json));
}
