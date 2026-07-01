import { NextResponse } from "next/server";
import { runBatch } from "@/lib/triage/batch";
import type { RawMessage, TriageItem } from "@/lib/triage/types";

// Runs the triage batch server-side (the Gemini provider must not run in the
// browser). POST { messages: RawMessage[] } -> { items: TriageItem[] }.

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messages = body?.messages as RawMessage[] | undefined;
    if (!Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Body must be { messages: [{ message: string }] }" },
        { status: 400 },
      );
    }

    const results = await runBatch(messages);
    const items: TriageItem[] = messages.map((m, i) => ({
      id: results[i].decision.message_id,
      message: m.message,
      result: results[i],
    }));
    return NextResponse.json({ items });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
