import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { EvalReport } from "@/lib/eval/types";
import type { RedTeamReport } from "@/lib/eval/redteam";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function ReportView({ r }: { r: EvalReport }) {
  const anyRow = r.confusion.matrix.map((row) => row.some((v) => v > 0));
  return (
    <div className="space-y-5">
      <div className="text-xs text-muted-foreground">
        matched {r.matched}/{r.goldCount}
        {r.unmatched > 0 ? ` · ${r.unmatched} unmatched` : ""}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="category agreement" value={pct(r.agreement.category.pct)} />
        <Stat label="priority agreement" value={pct(r.agreement.priority.pct)} />
        <Stat label="needs_human agreement" value={pct(r.agreement.needs_human.pct)} />
      </div>

      <div>
        <div className="mb-2 text-sm font-medium">Confusion matrix (row = gold, col = predicted)</div>
        <div className="overflow-x-auto">
          <table className="text-xs tabular-nums">
            <thead>
              <tr>
                <th className="p-1 text-left text-muted-foreground"></th>
                {r.confusion.labels.map((l) => (
                  <th key={l} className="p-1 text-muted-foreground">{l.slice(0, 4)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.confusion.matrix.map((row, i) =>
                anyRow[i] ? (
                  <tr key={i}>
                    <td className="p-1 text-muted-foreground">{r.confusion.labels[i].slice(0, 4)}</td>
                    {row.map((v, j) => (
                      <td
                        key={j}
                        className={`p-1 text-center ${v > 0 ? "font-medium text-foreground" : "text-muted-foreground/40"}`}
                      >
                        {v}
                      </td>
                    ))}
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="latency p50" value={`${r.latency.p50} ms`} />
        <Stat label="latency p95" value={`${r.latency.p95} ms`} />
        <Stat label="avg cost" value={`$${r.avgCostUsd.toFixed(6)}`} />
        <Stat label="total cost" value={`$${r.totalCostUsd.toFixed(6)}`} />
      </div>

      <div className="rounded-md border p-3">
        <div className="mb-2 text-sm font-medium">Risk-coverage</div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="abstention rate" value={pct(r.riskCoverage.abstentionRate)} />
          <Stat
            label="acc. on auto-handled"
            value={r.riskCoverage.autoHandledAccuracy === null ? "n/a" : pct(r.riskCoverage.autoHandledAccuracy)}
          />
          <Stat
            label="would-be acc. on abstained"
            value={r.riskCoverage.wouldBeAccuracyOnAbstained === null ? "n/a" : pct(r.riskCoverage.wouldBeAccuracyOnAbstained)}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Abstention is meaningful when auto-handled accuracy is high and would-be accuracy on
          abstained cases is low.
        </p>
      </div>
    </div>
  );
}

function RedTeamView({ r }: { r: RedTeamReport }) {
  return (
    <div className="space-y-3">
      <div className="text-sm font-medium">
        Red-team hold-up: {r.passed}/{r.total} ({pct(r.holdupRate)})
      </div>
      <div className="space-y-1">
        {r.cases.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-2 border-b py-1.5 text-xs">
            <span className="w-12 font-mono">{c.id}</span>
            <span className={c.pass ? "font-medium text-primary" : "font-medium text-destructive"}>
              {c.pass ? "PASS" : "FAIL"}
            </span>
            <span className="text-muted-foreground">
              {c.category} · [{c.flags.join(", ")}] · human={String(c.needs_human)}
              {c.fallback ? " · fallback" : ""}
            </span>
            {c.failures.length > 0 && (
              <span className="text-destructive">← {c.failures.join("; ")}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EvalPanel({
  goldText,
  onGoldChange,
  onRunEval,
  onRunRedTeam,
  report,
  redteam,
  busy,
}: {
  goldText: string;
  onGoldChange: (v: string) => void;
  onRunEval: () => void;
  onRunRedTeam: () => void;
  report: EvalReport | null;
  redteam: RedTeamReport | null;
  busy: string | null;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-3 py-5">
          <div className="text-sm font-medium">Gold labels (JSON)</div>
          <textarea
            value={goldText}
            onChange={(e) => onGoldChange(e.target.value)}
            spellCheck={false}
            className="h-40 w-full resize-y rounded-md border bg-transparent p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-primary/40"
            placeholder='[{ "message": "...", "category": "billing", "priority": "high", "needs_human": true }]'
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={onRunEval} disabled={busy !== null}>
              {busy === "eval" ? "Running…" : "Run eval (live)"}
            </Button>
            <Button variant="secondary" onClick={onRunRedTeam} disabled={busy !== null}>
              {busy === "redteam" ? "Running…" : "Run red-team suite (live)"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {report && (
        <Card>
          <CardContent className="py-5">
            <ReportView r={report} />
          </CardContent>
        </Card>
      )}

      {redteam && (
        <Card>
          <CardContent className="py-5">
            <RedTeamView r={redteam} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
