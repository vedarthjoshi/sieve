import type { TriageItem } from "@/lib/triage/types";
import { MessageCard } from "./MessageCard";

function Lane({
  title,
  subtitle,
  items,
  accent,
}: {
  title: string;
  subtitle: string;
  items: TriageItem[];
  accent?: boolean;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between border-b pb-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              accent ? "bg-primary" : "bg-emerald-500"
            }`}
          />
          <h2 className="text-sm font-semibold">{title}</h2>
          <span className="text-xs text-muted-foreground">· {subtitle}</span>
        </div>
        <span
          className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
            accent
              ? "bg-primary/10 text-primary"
              : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          }`}
        >
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
          None.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((i) => (
            <MessageCard key={i.id} item={i} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Queue split into an auto-handled lane and a "Needs review" lane. */
export function QueueView({ items }: { items: TriageItem[] }) {
  const review = items.filter((i) => i.result.decision.needs_human);
  const auto = items.filter((i) => !i.result.decision.needs_human);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Lane title="Auto-handled" subtitle="cleared by the classifier" items={auto} />
      <Lane title="Needs review" subtitle="routed to a human" items={review} accent />
    </div>
  );
}
