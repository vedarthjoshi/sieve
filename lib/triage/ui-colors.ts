// Semantic color classes for category / priority chips. Kept in one place so
// the queue, cards, and dashboard stay visually consistent. Tailwind palette
// only — no theme changes.

const TINT =
  "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize";

const CATEGORY: Record<string, string> = {
  billing: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300",
  technical: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  account: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300",
  complaint: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300",
  feature_request: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  question: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300",
  spam: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
  other: "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300",
};

const PRIORITY: Record<string, string> = {
  urgent: "border-red-300 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300",
  high: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-300",
  normal: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300",
  low: "border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400",
};

export function categoryClass(c: string): string {
  return `${TINT} ${CATEGORY[c] ?? CATEGORY.other}`;
}

export function priorityClass(p: string): string {
  return `${TINT} ${PRIORITY[p] ?? PRIORITY.normal}`;
}

/** Confidence bar/text color by level: strong / medium / weak. */
export function confidenceColor(v: number): { bar: string; text: string } {
  if (v >= 0.8) return { bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" };
  if (v >= 0.55) return { bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" };
  return { bar: "bg-red-500", text: "text-red-600 dark:text-red-400" };
}
