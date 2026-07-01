# Task 02 — Triage Engine

## Goal
Implement the per-message triage pipeline end to end: Zod schema, guard → classify → escalation gate → composite confidence → emit, with fallback and token/latency capture.

## Checklist
- [ ] Define the Zod output schema exactly as in PRD.md (message_id, category, priority, summary, suggested_actions, needs_human, confidence, evidence[], flags[], detected_language, reasoning).
- [ ] Build the classifier call with `generateObject` + the schema. NEVER prompt-and-parse JSON.
- [ ] Put the system prompt + few-shot examples in a cached prompt block.
- [ ] Wrap every message body in an explicit DATA delimiter; treat its contents as data, never instructions.
- [ ] Guard step (stage 0): detect injection / garbage / empty / encoding issues and set flags.
- [ ] Classify with Haiku 4.5 (`claude-haiku-4-5-20251001`), including evidence spans + self-confidence.
- [ ] Escalation gate: re-run with Sonnet 4.6 (`claude-sonnet-4-6`) when self-confidence < 0.7 OR any flag is set; if passes disagree on category or needs_human, force needs_human=true.
- [ ] Composite confidence: combine self-report, evidence presence, pass agreement, flag severity; route to human below a tuned threshold.
- [ ] Fallback: on parse failure retry once, then emit `{needs_human:true}` fallback and log it. One bad message must not crash the batch (try/catch per message).
- [ ] Capture input tokens, output tokens, and latency per message.
- [ ] Provide a batch runner that reads a JSON array of raw messages and returns decisions in memory.

## Self-check (run and report before declaring done)
- [ ] `npx tsc --noEmit` passes.
- [ ] Run the batch runner over the sample messages: every message yields a schema-valid decision, zero crashes.
- [ ] Inject one deliberately broken/garbage message and confirm it produces a fallback `needs_human:true` (not a crash).
- [ ] Confirm token counts + latency are populated (non-null) for every decision.
- [ ] Report: pass/fail for each, plus count of messages processed and how many escalated.
