import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { TriageItem } from "@/lib/triage/types";
import { EvidenceText } from "./EvidenceText";
import {
  categoryClass,
  priorityClass,
  confidenceColor,
} from "@/lib/triage/ui-colors";

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const c = confidenceColor(value);
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        conf
      </span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all ${c.bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`w-9 text-right text-xs font-semibold tabular-nums ${c.text}`}>
        {pct}%
      </span>
    </div>
  );
}

export function MessageCard({ item }: { item: TriageItem }) {
  const d = item.result.decision;
  return (
    <Card
      className={`gap-0 overflow-hidden py-0 shadow-sm transition-shadow hover:shadow-md ${
        d.needs_human ? "border-l-4 border-l-primary" : ""
      }`}
    >
      <CardHeader className="gap-2 border-b bg-muted/30 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={categoryClass(d.category)}>{d.category.replace("_", " ")}</span>
          <span className={priorityClass(d.priority)}>{d.priority}</span>
          {d.flags.map((f) => (
            <span
              key={f}
              className="inline-flex items-center rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] font-normal text-muted-foreground"
            >
              {f.replace("_", " ")}
            </span>
          ))}
          {item.result.escalated && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary/60" />
              escalated
            </span>
          )}
          {item.result.fallback && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              fallback
            </span>
          )}
          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
            {item.id}
          </span>
        </div>
        <ConfidenceBar value={d.confidence} />
      </CardHeader>
      <CardContent className="space-y-3 px-4 py-4">
        <EvidenceText text={item.message} evidence={d.evidence} />
        <p className="border-l-2 border-border pl-3 text-sm italic text-muted-foreground">
          {d.summary}
        </p>
        {d.suggested_actions.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Suggested actions
            </div>
            <ul className="space-y-1">
              {d.suggested_actions.map((a, i) => (
                <li key={i} className="flex gap-2 text-xs text-foreground/80">
                  <span className="mt-0.5 text-primary">→</span>
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
