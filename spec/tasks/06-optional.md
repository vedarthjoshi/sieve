# Task 06 — Optional: Grounded Reply Drafts

## Goal
For `category=question`, draft a reply grounded ONLY in `app-info.md`, with the same evidence rule and always human-in-the-loop. Build this last, only if the core is solid.

## Checklist
- [ ] Confirm Tasks 01–05 pass before starting (core must be solid).
- [ ] Create `app-info.md` as the sole knowledge source for reply drafts.
- [ ] For `category=question`, generate a draft reply with `generateObject` grounded only in app-info.md.
- [ ] Evidence rule: nothing in the draft that isn't supported by app-info; cite the supporting span.
- [ ] If confidence is high AND the answer is in app-info: surface as "ready to send, pending human approval".
- [ ] If confidence is low OR the answer isn't in app-info: mark human-needed, do not fabricate.
- [ ] Show drafts in the UI with an explicit human approval step (never auto-send).

## Self-check (run and report before declaring done)
- [ ] `npx tsc --noEmit` passes.
- [ ] Ask an in-scope question: draft is produced, every claim traceable to app-info, marked "ready to send, pending approval".
- [ ] Ask a question NOT covered by app-info: system marks human-needed and does NOT invent an answer.
- [ ] Confirm no draft can be sent without a human approval action.
- [ ] Report: pass/fail for each, with the two example drafts.
