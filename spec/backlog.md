# Backlog — parked ideas

Per CLAUDE.md rule 6: never expand scope silently. Ideas that fall outside the
current task get parked here instead of being built.

## Parked
- **Free-tier rate-limit pacing (gemini branch).** Gemini free tier caps requests
  (~20/min for gemini-2.5-flash-lite). Back-to-back batches throttle and fall
  back. Options if it becomes a problem: add a small inter-call delay in the
  batch runner, honor the API's `retry-after`, or run on paid tier. Not built —
  the retry-once + fallback already keeps it from crashing.
