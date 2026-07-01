# Task 01 — Scaffold

## Goal
Stand up an empty-but-running Next.js app with the full toolchain (TS, Tailwind, shadcn/ui, Vercel AI SDK, Zod) and a gitignored `.env.local` for the Anthropic key. No triage logic yet.

## Checklist
- [ ] Create Next.js App Router project with TypeScript + Tailwind.
- [ ] Install and init shadcn/ui; add a couple of base components (button, card, badge).
- [ ] Add dependencies: `ai`, `@ai-sdk/anthropic`, `zod`.
- [ ] Create `.env.local` with `ANTHROPIC_API_KEY=` and confirm `.env.local` is in `.gitignore`.
- [ ] Add `.env.example` (no secrets) documenting required env vars.
- [ ] Configure Inter font and a single accent color in the Tailwind theme.
- [ ] Add a minimal landing page that renders (placeholder, no logic).
- [ ] Create `spec/backlog.md` for parked ideas.

## Self-check (run and report before declaring done)
- [ ] `npx tsc --noEmit` passes with no errors.
- [ ] `npm run dev` starts and the landing page loads at localhost without errors in the console.
- [ ] `git status` shows `.env.local` is NOT tracked.
- [ ] Report: pass/fail for each of the above verbatim.
