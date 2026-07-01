# Sieve

Reads a batch of raw customer-support messages and, for each, emits a **structured, cited triage decision** — category, priority, a one-line summary, suggested actions, and an explicit **needs-a-human** call. Knowing when to hand a ticket off to a human is treated as a feature, not a failure.

## What's in it

- **Structured output only** — every model call uses the Vercel AI SDK `generateObject` + a **Zod schema**, so a response can never come back as a malformed shape. No prompt-and-parse.
- **Evidence-cited** — no fact is asserted without an evidence span quoting the exact message text; anything that can't be cited lowers confidence instead of being claimed.
- **Injection-safe** — message content is handled as DATA inside a delimiter; embedded "ignore previous instructions"-style commands are flagged and never obeyed.
- **Two-tier with escalation** — a cheap/fast model classifies clear tickets; low-confidence or flagged ones escalate to a stronger model, and if the two passes disagree the ticket is forced to a human.
- **Composite confidence** — the model's self-report is adjusted by objective signals (evidence present, cross-pass agreement, flag severity) before deciding to auto-handle or hand off.
- **Resilient** — one bad message never crashes the batch: try/catch per message, retry-once, bounded backoff on transient API errors, fail-fast on quota exhaustion, and a safe `needs_human` fallback.
- **Evaluable** — a built-in eval harness (per-field agreement, category confusion matrix, latency p50/p95, cost, and a **risk-coverage** metric) plus a one-click **11-case red-team suite** (injection, sarcasm, multi-issue, non-English, garbage, mojibake, out-of-scope, spam, and controls).
- **A real UI** — a triage queue split into auto-handled and needs-review lanes with inline evidence highlighting, a trust dashboard, and an eval panel.

## Pipeline (per message)

| Stage | What it does |
|---|---|
| 0. Guard | Cheap deterministic checks before any model call: empty/garbage, injection markers, encoding issues. Short-circuits obviously-empty input so we don't pay to classify it. |
| 1. Classify | Fast model (`gemini-2.5-flash-lite`) classifies with evidence spans and a self-reported confidence. |
| 2. Escalation gate | Confidence `< 0.7` or any flag → a second pass on a stronger model (`gemini-2.5-flash`); the passes disagreeing forces `needs_human`. |
| 3. Composite confidence | Blend the self-report with verifiable signals; below the tuned `HUMAN_THRESHOLD` route to a human. |
| 4. Emit | Zod-validated JSON; retry once on failure, then a safe fallback. Tokens and latency recorded for every call. |

Composite confidence starts from the model's number and subtracts for unverifiable signals — no evidence `−0.20`, escalated-and-disagreed `−0.30`, severe flag `−0.15`, soft flag `−0.05`, escalated-and-agreed `+0.05` — clamped to `[0,1]`; below `0.55` it routes to a human. The weights live in one file: [`lib/triage/confidence.ts`](lib/triage/confidence.ts).

## Output schema (Zod-enforced)

```
message_id, category, priority, summary, suggested_actions[],
needs_human, confidence (0..1),
evidence: [{ field, span }],   // exact quote from the message
flags, detected_language, reasoning
```

## Getting started

Requires Node 18+.

```bash
npm install
```

Add your Gemini API key to `.env.local` (gitignored — keys are never committed):

```
GOOGLE_GENERATIVE_AI_API_KEY=your-key-here
```

Run the dev server and open http://localhost:3000:

```bash
npm run dev
```

Paste a JSON array of messages (or click **Load sample results** for offline demo data), then **Run triage**.

## Self-checks (offline — no API key or credit needed)

Each uses a mock classifier, so the full pipeline is exercised deterministically.

```bash
npm run typecheck        # tsc --noEmit
npm run triage:test      # engine: guard, escalation, fallback, batch isolation
npm run eval:test        # eval metrics: agreement, confusion, risk-coverage
npm run redteam:test     # 11 adversarial cases
```

## Stack

Next.js (App Router) · TypeScript · Tailwind · shadcn/ui · Vercel AI SDK · Zod. No database — JSON files / in-memory. Models via `@ai-sdk/google`: `gemini-2.5-flash-lite` (default classifier) and `gemini-2.5-flash` (escalation).
