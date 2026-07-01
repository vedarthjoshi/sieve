import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { parseRedTeamCases, runRedTeam } from "@/lib/eval/redteam";

// Runs the built-in red-team suite (data/redteam.json) through the pipeline.
// POST -> { report: RedTeamReport }.

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST() {
  try {
    const path = join(process.cwd(), "data", "redteam.json");
    const cases = parseRedTeamCases(readFileSync(path, "utf8"));
    const report = await runRedTeam(cases);
    return NextResponse.json({ report });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
