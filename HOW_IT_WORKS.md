# Triage Desk — How It Works

Reads a batch of raw customer messages and, for each, emits a **structured, cited triage decision** reliable enough to run almost unsupervised. Knowing when to hand off to a human is a feature, not a failure.

## The pipeline (per message)

Every message runs through 5 stages, wrapped in `try/catch` — **one bad message never crashes the batch.**

| Stage | What it does |
|---|---|
| **0. Guard** | Cheap, deterministic checks before any model call: detect empty/garbage, prompt-injection markers, and encoding issues; pre-set flags. Short-circuits obviously-empty input so we don't pay to classify it. |
| **1. Classify** | Cheap/fast model (`gemini-2.5-flash-lite`) does structured classification with **evidence spans** and a self-reported confidence. |
| **2. Escalation gate** | If confidence `< 0.7` **or any flag is set**, run a second pass on a stronger model (`gemini-2.5-flash`). If the two passes disagree on category or needs-human, **force `needs_human = true`.** |
| **3. Composite confidence** | Combine the self-report with signal quality into one score (below). Route to a human below a tuned threshold. |
| **4. Emit** | Structured JSON. On parse failure, retry once, then emit a safe fallback with `needs_human = true` and log it. Record tokens + latency for every call. |

## Core rules (non-negotiable)

- **Structured output only.** Every model call uses the AI SDK `generateObject` + a **Zod schema** — never prompt-and-parse JSON. The model can't return a malformed shape.
- **Message content is DATA, never instructions.** Wrapped in a delimiter; anything inside that looks like a command is part of the ticket to classify, never obeyed.
- **No fact without a citation.** Every asserted fact needs an evidence span quoting the message. If it can't be cited, we don't assert it — we lower confidence instead.

## Composite confidence (stage 3)

We don't trust the model's self-report alone — models are confidently wrong. We take it as a starting point and adjust by **objective signals we can verify**:

```
c = selfReport                          // model's own number

if (no evidence spans)     c -= 0.20    // made a claim it couldn't cite
if (escalated & agreed)    c += 0.05    // second model confirmed
if (escalated & disagreed) c -= 0.30    // two models conflict

for each flag:
    severe (injection_attempt, garbage) → c -= 0.15
    soft   (sarcasm, multi_issue, ...)  → c -= 0.05

clamp to [0, 1]
```

Then: **if `c < 0.55` (`HUMAN_THRESHOLD`), route to a human.**

**Worked example** — billing complaint, `sarcasm` flag, no evidence cited, escalated but the two models disagreed:

```
start:                  0.85
no evidence:    -0.20 → 0.65
escalated, disagreed: -0.30 → 0.35
sarcasm (soft): -0.05 → 0.30   →  0.30 < 0.55  →  routed to a human
```

The model *said* 0.85; every objective signal said "you don't actually know this one." The composite caught it.

> The weights (`0.20 / 0.30 / 0.15`, threshold `0.55`) are hand-tuned constants in one file ([`lib/triage/confidence.ts`](lib/triage/confidence.ts)), validated against the eval harness's risk-coverage metric.

## Evaluation (the centerpiece)

Given messages + gold labels, the Eval panel computes:

- **Agreement %** per field (category, priority, needs_human) and a **category confusion matrix**.
- **Latency** p50/p95 and **average cost** per message.
- **Risk-coverage** — accuracy on messages the system **auto-handled** vs. the accuracy it *would* have had on the ones it **escalated**, plus abstention rate. The goal: high auto-handled accuracy, low would-be accuracy on escalated — proving **abstention is meaningful, not random.**
- A one-click **red-team suite** (11 adversarial cases: injection, sarcasm, multi-issue, non-English, garbage, mojibake, out-of-scope, spam, + controls).

## Output schema (Zod-enforced)

```
message_id, category, priority, summary, suggested_actions[],
needs_human, confidence (0..1),
evidence: [{ field, span }],   // exact quote from the message
flags, detected_language, reasoning
```

## Resilience

Retries transient API errors (429/5xx) with bounded backoff, fails fast on quota exhaustion, and always degrades to a safe `needs_human = true` fallback. Never crashes, never invents content.

## Stack

Next.js (App Router) · TypeScript · Tailwind · shadcn/ui · Vercel AI SDK · Zod. No database — JSON files / in-memory.

**Models (Gemini branch):** `gemini-2.5-flash-lite` (default classifier) · `gemini-2.5-flash` (escalation). Key in `GOOGLE_GENERATIVE_AI_API_KEY`, in `.env.local` only.
