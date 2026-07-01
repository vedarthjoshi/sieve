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
      <div className="flex items-baseline justify-between border-b pb-2">
        <h2 className={`text-sm font-semibold ${accent ? "text-primary" : ""}`}>
          {title}
        </h2>
        <span className="text-xs text-muted-foreground">
          {subtitle} · {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">None.</p>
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
      <Lane title="Queue" subtitle="Auto-handled" items={auto} />
      <Lane title="Needs review" subtitle="Routed to a human" items={review} accent />
    </div>
  );
}
