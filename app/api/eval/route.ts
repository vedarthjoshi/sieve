import { NextResponse } from "next/server";
import { runBatch } from "@/lib/triage/batch";
import { evaluate } from "@/lib/eval/harness";
import { GoldLabelsSchema } from "@/lib/eval/labels";
import type { RawMessage, TriageItem } from "@/lib/triage/types";

// Runs the batch and scores it against pasted gold labels.
// POST { messages: RawMessage[], gold: GoldLabel[] } -> { items, report }.

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messages = body?.messages as RawMessage[] | undefined;
    if (!Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Body must include messages: [{ message: string }]" },
        { status: 400 },
      );
    }
    const goldParsed = GoldLabelsSchema.safeParse(body?.gold);
    if (!goldParsed.success) {
      return NextResponse.json(
        { error: "Invalid gold labels: expected [{ message, category, priority, needs_human }]" },
        { status: 400 },
      );
    }

    const results = await runBatch(messages);
    const items: TriageItem[] = messages.map((m, i) => ({
      id: results[i].decision.message_id,
      message: m.message,
      result: results[i],
    }));
    const report = evaluate(messages, results, goldParsed.data);
    return NextResponse.json({ items, report });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
