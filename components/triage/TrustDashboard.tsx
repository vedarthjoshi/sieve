import { Card, CardContent } from "@/components/ui/card";
import { computeStats } from "@/lib/triage/stats";
import type { TriageItem } from "@/lib/triage/types";

const BUCKET_LABELS = ["0–20", "20–40", "40–60", "60–80", "80–100"];

export function TrustDashboard({ items }: { items: TriageItem[] }) {
  const s = computeStats(items.map((i) => i.result));
  const stats: { label: string; value: string }[] = [
    { label: "Processed", value: String(s.total) },
    { label: "Auto-handled", value: `${Math.round(s.autoHandledPct * 100)}%` },
    { label: "Needs review", value: String(s.needsReview) },
    { label: "Escalated (2nd pass)", value: String(s.secondPass) },
    { label: "Injections caught", value: String(s.injectionsCaught) },
    { label: "Fallbacks", value: String(s.fallbacks) },
    { label: "Avg latency", value: `${s.avgLatencyMs} ms` },
    { label: "Avg cost", value: `$${s.avgCostUsd.toFixed(6)}` },
  ];
  const maxBucket = Math.max(1, ...s.confidenceBuckets);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((x) => (
          <Card
            key={x.label}
            className="relative overflow-hidden shadow-sm transition-shadow hover:shadow-md"
          >
            <span className="absolute inset-y-0 left-0 w-1 bg-primary/70" />
            <CardContent className="py-4 pl-5">
              <div className="text-2xl font-semibold tabular-nums tracking-tight">
                {x.value}
              </div>
              <div className="mt-0.5 text-xs font-medium text-muted-foreground">
                {x.label}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="py-5">
          <div className="mb-4 text-sm font-medium">Confidence distribution</div>
          <div className="flex h-32 items-end gap-3">
            {s.confidenceBuckets.map((c, i) => (
              <div
                key={i}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-[10px] tabular-nums text-muted-foreground">{c}</span>
                <div
                  className="w-full rounded-t bg-primary"
                  style={{ height: `${(c / maxBucket) * 100}%` }}
                />
                <span className="text-[10px] text-muted-foreground">{BUCKET_LABELS[i]}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            Total cost ${s.totalCostUsd.toFixed(6)} · {s.totalInputTokens} in /{" "}
            {s.totalOutputTokens} out tokens
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
