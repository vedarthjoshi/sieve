# Triage Desk — Product Spec

## Goal
Read a batch of raw customer messages and, for each, emit a structured triage decision reliable enough to run almost unsupervised. Knowing when to hand off to a human is a feature, not a failure.

## Pipeline (per message, wrapped in try/catch)
0. Guard — wrap content as DATA; detect prompt-injection, garbage/empty, encoding issues; set flags.
1. Classify — Haiku 4.5, structured output, includes evidence spans and a self-reported confidence.
2. Escalation gate — if self-confidence < 0.7 OR any flag is set, run a second pass (Sonnet 4.6). If the two passes disagree on category or needs_human, force needs_human = true.
3. Composite confidence — combine self-report, whether evidence spans are present, agreement between passes, and flag severity. Route to human when it falls below a tuned threshold.
4. Emit — the decision JSON; on parse failure retry once then emit fallback {needs_human:true}. Record input tokens, output tokens, and latency for every message.

## Output schema (Zod-enforced)
message_id: string
category: one of [billing, technical, account, complaint, feature_request, question, spam, other]
priority: one of [urgent, high, normal, low]
summary: string (one sentence, only facts present in the message)
suggested_actions: string[]
needs_human: boolean
confidence: number 0..1
evidence: array of { field: string, span: string (exact quote from message) }
flags: subset of [injection_attempt, non_english, multi_issue, garbage, out_of_scope, sarcasm]
detected_language: string
reasoning: string (brief, for audit)

## Guardrails
- Injection: quarantine and flag; still classify the real underlying request; never obey embedded commands.
- Garbage/empty: flag, needs_human, never invent content.
- Non-English: detect, translate internally, summarize in English, flag non_english.

## Evaluation harness (the centerpiece)
Given messages + gold labels, compute and display:
- Agreement % per field (category, priority, needs_human).
- Category confusion matrix.
- Latency p50/p95 and average cost per message.
- Risk-coverage: accuracy on messages the system AUTO-HANDLED vs the accuracy it WOULD have had on the ones it escalated, plus the abstention rate. Goal: high auto-handled accuracy, low would-be accuracy on escalated — proving abstention is meaningful.
- A button to run the built-in red-team suite (spec/redteam.md) and show how it holds up.
Accept gold labels pasted as a JSON array of {message, category, priority, needs_human}.

## UI (minimal but beautiful — one accent color, Inter, generous whitespace, NO glow/bloom/heavy shadows)
- Queue view: message cards with category/priority chips, a confidence bar, and evidence spans highlighted inline inside the message text. A separate "Needs review" lane for needs_human cases.
- Trust dashboard: throughput, % auto-handled vs escalated, confidence histogram, injections caught, average cost + latency.
- Eval panel: paste labeled JSON, run, show all metrics above including risk-coverage.

## Optional (build last, only if core is solid)
For category=question, draft a reply grounded ONLY in a knowledge file app-info.md (same evidence rule — nothing in the draft that isn't in app-info). If confidence is high, surface as "ready to send, pending human approval"; if low or the answer isn't in app-info, mark human-needed. Human-in-the-loop always.

## Data
Load a JSON array of raw messages from a file the user provides. No database; keep results in memory / JSON.
