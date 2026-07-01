import type { Evidence } from "./schema";

// Pure helpers for inline evidence highlighting. Given the message text and the
// evidence spans (exact quotes), produce the segments to render, marking which
// parts are cited. Spans that don't match verbatim are skipped (never throw).

export interface Segment {
  text: string;
  highlighted: boolean;
}

interface Range {
  start: number;
  end: number;
}

/** Merged, non-overlapping character ranges for the given spans, in order. */
export function highlightRanges(text: string, spans: string[]): Range[] {
  const ranges: Range[] = [];
  const seen = new Set<string>();
  for (const raw of spans) {
    const span = (raw ?? "").trim();
    if (span.length === 0 || seen.has(span)) continue;
    seen.add(span);
    const idx = text.indexOf(span);
    if (idx >= 0) ranges.push({ start: idx, end: idx + span.length });
  }
  ranges.sort((a, b) => a.start - b.start);

  const merged: Range[] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

/** Split the text into ordered segments, each flagged highlighted or not. */
export function toSegments(text: string, evidence: Evidence[]): Segment[] {
  const ranges = highlightRanges(
    text,
    evidence.map((e) => e.span),
  );
  if (ranges.length === 0) return [{ text, highlighted: false }];

  const segments: Segment[] = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) {
      segments.push({ text: text.slice(cursor, r.start), highlighted: false });
    }
    segments.push({ text: text.slice(r.start, r.end), highlighted: true });
    cursor = r.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }
  return segments;
}
