# Task 03 — Eval Harness

## Goal
Given messages + gold labels, compute the full metric set: per-field agreement, category confusion matrix, cost/latency percentiles, and the risk-coverage analysis. Include a hook to run the red-team suite.

## Checklist
- [ ] Accept gold labels pasted as a JSON array of `{message, category, priority, needs_human}`.
- [ ] Match each gold label to its triage decision by message.
- [ ] Compute per-field agreement %: category, priority, needs_human.
- [ ] Build the category confusion matrix (gold vs predicted).
- [ ] Compute latency p50/p95 and average cost per message (from token counts).
- [ ] Risk-coverage: accuracy on AUTO-HANDLED messages vs the accuracy it WOULD have had on ESCALATED messages, plus abstention rate.
- [ ] Expose a runner that executes the built-in red-team suite (spec/redteam.md) and returns how the system held up.
- [ ] Return all metrics as a structured object the UI can render.

## Self-check (run and report before declaring done)
- [ ] `npx tsc --noEmit` passes.
- [ ] Feed a small hand-checked labeled set; verify agreement %, confusion matrix, and cost/latency numbers by hand against the raw decisions.
- [ ] Confirm risk-coverage reports auto-handled accuracy ≥ would-be escalated accuracy on the sample (abstention is meaningful) — or explain honestly if it doesn't.
- [ ] Confirm the red-team runner executes and returns per-case results.
- [ ] Report: pass/fail for each, plus the computed numbers.
