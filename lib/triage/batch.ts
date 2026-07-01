import { runTriage, type EngineDeps } from "./engine";
import type { RawMessage, TriageResult } from "./types";

// Batch runner: read a JSON array of raw messages and return an in-memory list
// of decisions. Messages run with BOUNDED CONCURRENCY — a handful in flight at
// once — so a 40-message batch finishes in a couple of minutes instead of
// stalling past the API route's time limit, while still capping simultaneous
// Gemini calls so we don't trip per-minute rate limits. Order is preserved and
// each runTriage keeps its own try/catch, so one bad message never disturbs the
// others.

/** Max simultaneous in-flight classifications. Tuned to stay under Gemini RPM. */
export const DEFAULT_CONCURRENCY = 6;

export async function runBatch(
  messages: RawMessage[],
  deps?: EngineDeps,
  concurrency: number = DEFAULT_CONCURRENCY,
): Promise<TriageResult[]> {
  const results: TriageResult[] = new Array(messages.length);
  let next = 0;

  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= messages.length) return;
      const raw = messages[i];
      const id = raw.id ?? `msg-${i + 1}`;
      results[i] = await runTriage(raw.message ?? "", id, deps);
    }
  }

  const lanes = Math.max(1, Math.min(concurrency, messages.length));
  await Promise.all(Array.from({ length: lanes }, () => worker()));
  return results;
}
