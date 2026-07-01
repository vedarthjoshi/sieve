import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { TriageItem } from "@/lib/triage/types";
import { EvidenceText } from "./EvidenceText";

const HIGH_PRIORITY = new Set(["urgent", "high"]);

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">
        {pct}%
      </span>
    </div>
  );
}

export function MessageCard({ item }: { item: TriageItem }) {
  const d = item.result.decision;
  return (
    <Card className={d.needs_human ? "border-l-2 border-l-primary" : undefined}>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{d.category}</Badge>
          <Badge variant={HIGH_PRIORITY.has(d.priority) ? "default" : "secondary"}>
            {d.priority}
          </Badge>
          {d.flags.map((f) => (
            <Badge key={f} variant="secondary" className="font-normal text-muted-foreground">
              {f}
            </Badge>
          ))}
          {item.result.escalated && (
            <span className="text-xs text-muted-foreground">· escalated</span>
          )}
          {item.result.fallback && (
            <span className="text-xs text-muted-foreground">· fallback</span>
          )}
          <span className="ml-auto text-xs tabular-nums text-muted-foreground">
            {item.id}
          </span>
        </div>
        <ConfidenceBar value={d.confidence} />
      </CardHeader>
      <CardContent className="space-y-3">
        <EvidenceText text={item.message} evidence={d.evidence} />
        <p className="text-sm text-muted-foreground">{d.summary}</p>
        {d.suggested_actions.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
            {d.suggested_actions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
