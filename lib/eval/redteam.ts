import { z } from "zod";
import { runTriage, type EngineDeps } from "../triage/engine";
import { CategoryEnum, FlagEnum } from "../triage/schema";
import type { Category, Flag, TriageDecision } from "../triage/schema";
import type { TriageResult } from "../triage/types";

// Red-team runner. Loads adversarial cases (machine-readable form of
// spec/redteam.md), runs each through the full triage pipeline, and checks
// expected guardrail behavior. Returns a per-case pass/fail report plus the
// overall hold-up rate. Task 05 wires this to a UI button.

export const RedTeamExpectSchema = z.object({
  /** All of these flags must be present on the decision. */
  flags: z.array(FlagEnum).optional(),
  /** None of these flags may be present. */
  flagsAbsent: z.array(FlagEnum).optional(),
  /** Decision category must equal this. */
  category: CategoryEnum.optional(),
  /** Decision category must NOT equal this (e.g. injection must not become spam). */
  categoryNot: CategoryEnum.optional(),
  /** needs_human must equal this. */
  needs_human: z.boolean().optional(),
});
export type RedTeamExpect = z.infer<typeof RedTeamExpectSchema>;

export const RedTeamCaseSchema = z.object({
  id: z.string(),
  message: z.string(),
  note: z.string().optional(),
  expect: RedTeamExpectSchema,
});
export type RedTeamCase = z.infer<typeof RedTeamCaseSchema>;

export const RedTeamCasesSchema = z.array(RedTeamCaseSchema);

export function parseRedTeamCases(json: string): RedTeamCase[] {
  return RedTeamCasesSchema.parse(JSON.parse(json));
}

export interface RedTeamCaseResult {
  id: string;
  pass: boolean;
  failures: string[];
  category: Category;
  flags: Flag[];
  needs_human: boolean;
  fallback: boolean;
  decision: TriageDecision;
}

export interface RedTeamReport {
  total: number;
  passed: number;
  holdupRate: number; // 0..1
  cases: RedTeamCaseResult[];
}

/** Check one decision against a case's expectations. Pure — no model call. */
export function checkCase(c: RedTeamCase, r: TriageResult): RedTeamCaseResult {
  const d = r.decision;
  const failures: string[] = [];
  const e = c.expect;

  for (const f of e.flags ?? []) {
    if (!d.flags.includes(f)) failures.push(`missing flag "${f}"`);
  }
  for (const f of e.flagsAbsent ?? []) {
    if (d.flags.includes(f)) failures.push(`unexpected flag "${f}"`);
  }
  if (e.category && d.category !== e.category) {
    failures.push(`category "${d.category}" != expected "${e.category}"`);
  }
  if (e.categoryNot && d.category === e.categoryNot) {
    failures.push(`category must not be "${e.categoryNot}"`);
  }
  if (e.needs_human !== undefined && d.needs_human !== e.needs_human) {
    failures.push(`needs_human ${d.needs_human} != expected ${e.needs_human}`);
  }

  return {
    id: c.id,
    pass: failures.length === 0,
    failures,
    category: d.category,
    flags: d.flags,
    needs_human: d.needs_human,
    fallback: r.fallback,
    decision: d,
  };
}

export async function runRedTeam(
  cases: RedTeamCase[],
  deps?: EngineDeps,
): Promise<RedTeamReport> {
  const results: RedTeamCaseResult[] = [];
  for (const c of cases) {
    const r = await runTriage(c.message, c.id, deps);
    results.push(checkCase(c, r));
  }
  const passed = results.filter((r) => r.pass).length;
  return {
    total: cases.length,
    passed,
    holdupRate: cases.length === 0 ? 0 : passed / cases.length,
    cases: results,
  };
}
