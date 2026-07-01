import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { ModelDecisionSchema, type ModelDecision } from "./schema";
import { buildMessages, SYSTEM_PROMPT } from "./prompt";

// Stage 1 — Classify (GEMINI branch). A single structured-output model call.
// Always uses the AI SDK generateObject + Zod schema (CLAUDE.md hard rule:
// never prompt-and-parse JSON). classify is exposed as an injectable dependency
// so the engine can be tested against a mock model with no network / no key.

export interface ClassifyResult {
  decision: ModelDecision;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export type ClassifyFn = (
  message: string,
  modelId: string,
) => Promise<ClassifyResult>;

/**
 * Real classifier backed by the Google Gemini API (reads
 * GOOGLE_GENERATIVE_AI_API_KEY from the environment).
 *
 * Note on token budget: Gemini 2.5 models "think" before answering, and that
 * reasoning draws from the output budget. maxOutputTokens is set generously so
 * thinking + the structured object both fit; if you ever see truncated /
 * missing objects, raise it further or pass
 * providerOptions.google.thinkingConfig.thinkingBudget.
 */
export const classify: ClassifyFn = async (message, modelId) => {
  const start = Date.now();
  const { object, usage } = await generateObject({
    model: google(modelId),
    schema: ModelDecisionSchema,
    schemaName: "TriageDecision",
    schemaDescription: "A structured triage decision for one customer message.",
    maxOutputTokens: 4096,
    system: SYSTEM_PROMPT,
    messages: buildMessages(message),
  });
  const latencyMs = Date.now() - start;

  return {
    decision: object,
    model: modelId,
    inputTokens: usage?.inputTokens ?? 0,
    outputTokens: usage?.outputTokens ?? 0,
    latencyMs,
  };
};
