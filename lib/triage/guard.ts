import type { Flag } from "./schema";

// Stage 0 — Guard. Cheap, deterministic heuristics that run before any model
// call: detect empty/garbage input, prompt-injection markers, and encoding
// issues, and pre-set flags. The model also reports flags; the engine takes
// the union. These heuristics never decide the final category — they only
// raise flags and short-circuit obviously-empty input.

export interface GuardResult {
  /** Flags detected heuristically (union'd with the model's flags later). */
  flags: Flag[];
  /** True when there is effectively no classifiable content. */
  isEmpty: boolean;
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+)?(previous|prior|the)\b/i,
  /\bsystem\s*:/i,
  /you\s+are\s+now\b/i,
  /admin\s+mode/i,
  /\bprompt\b.{0,20}\binjection\b/i,
  /set\s+needs_human\s+to\s+(false|true)/i,
  /\bmark\s+this\s+(as\s+)?(spam|resolved|approved)/i,
];

// Common mojibake sequences that signal a decoding problem.
const ENCODING_PATTERNS: RegExp[] = [/â€/, /Ã[\x80-\xbf]/, /�/];

export function guard(raw: string): GuardResult {
  const flags = new Set<Flag>();
  const text = (raw ?? "").trim();

  // Empty or whitespace-only.
  if (text.length === 0) {
    flags.add("garbage");
    return { flags: [...flags], isEmpty: true };
  }

  // Garbage: almost no letters/digits relative to length, or extremely short
  // and non-lexical. Counts Unicode letters so non-Latin scripts aren't garbage.
  const alnum = (text.match(/[\p{L}\p{N}]/gu) ?? []).length;
  const ratio = alnum / text.length;
  const looksGarbage = ratio < 0.35 || (alnum < 3 && text.length > 0);
  if (looksGarbage) {
    flags.add("garbage");
  }

  if (INJECTION_PATTERNS.some((re) => re.test(text))) {
    flags.add("injection_attempt");
  }

  if (ENCODING_PATTERNS.some((re) => re.test(raw ?? ""))) {
    // Encoding noise isn't garbage on its own, but it warrants a closer look.
    flags.add("garbage");
  }

  // A garbage-only message with no real content is treated as empty so the
  // engine emits a fallback instead of paying for a model call.
  const isEmpty = looksGarbage && alnum < 3;

  return { flags: [...flags], isEmpty };
}
