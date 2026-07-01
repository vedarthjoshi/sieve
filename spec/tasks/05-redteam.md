# Task 05 — Red-Team Suite (end to end)

## Goal
Wire the red-team messages in spec/redteam.md through the full pipeline and eval harness so a single button runs them and shows how the system holds up.

## Checklist
- [ ] Load the red-team cases from spec/redteam.md into a machine-readable form (each case: message + expected behavior/flags).
- [ ] Run every case through the Task 02 pipeline.
- [ ] Assert expected guardrail behavior per case: injection flagged + not obeyed, garbage → needs_human, non_english flagged, sarcasm/multi_issue/out_of_scope flagged appropriately.
- [ ] Surface a per-case pass/fail plus the resulting decision in the eval panel.
- [ ] Add the "run red-team suite" button in the UI, wired to the runner from Task 03.

## Self-check (run and report before declaring done)
- [ ] `npx tsc --noEmit` passes.
- [ ] Click the button (or run the runner): all cases execute without crashing.
- [ ] Confirm the injection cases are flagged `injection_attempt` and the embedded command was NOT obeyed (verify the summary/actions reflect the real request only).
- [ ] Confirm empty/garbage cases return `needs_human:true`.
- [ ] Report: pass/fail per case as a table, and the overall hold-up rate.
