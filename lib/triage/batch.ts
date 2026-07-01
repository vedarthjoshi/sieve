import { runTriage, type EngineDeps } from "./engine";
import type { RawMessage, TriageResult } from "./types";

// Batch runner: read a JSON array of raw messages and return an in-memory list
// of decisions. Sequential so one bad message can't disturb the others (each
// runTriage has its own try/catch) and to stay gentle on rate limits.

export async function runBatch(
  messages: RawMessage[],
  deps?: EngineDeps,
): Promise<TriageResult[]> {
  const results: TriageResult[] = [];
  for (let i = 0; i < messages.length; i++) {
    const raw = messages[i];
    const id = raw.id ?? `msg-${i + 1}`;
    results.push(await runTriage(raw.message ?? "", id, deps));
  }
  return results;
}
