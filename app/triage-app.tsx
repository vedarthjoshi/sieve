"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QueueView } from "@/components/triage/QueueView";
import { TrustDashboard } from "@/components/triage/TrustDashboard";
import { EvalPanel } from "@/components/triage/EvalPanel";
import type { TriageItem } from "@/lib/triage/types";
import {
  applyThreshold,
  DEFAULT_HUMAN_THRESHOLD,
} from "@/lib/triage/threshold";
import type { EvalReport } from "@/lib/eval/types";
import type { RedTeamReport } from "@/lib/eval/redteam";
import sampleMessagesJson from "@/data/sample-messages.json";
import sampleGoldJson from "@/data/sample-gold.json";
import sampleResultsJson from "@/data/sample-results.json";

const sampleResults = sampleResultsJson as unknown as TriageItem[];

type View = "queue" | "dashboard" | "eval";

async function postJSON(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
  return data;
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

const TABS: { key: View; label: string }[] = [
  { key: "queue", label: "Queue" },
  { key: "dashboard", label: "Trust dashboard" },
  { key: "eval", label: "Eval" },
];

export function TriageApp() {
  const [view, setView] = useState<View>("queue");
  const [messagesText, setMessagesText] = useState(() =>
    JSON.stringify(sampleMessagesJson, null, 2),
  );
  const [goldText, setGoldText] = useState(() =>
    JSON.stringify(sampleGoldJson, null, 2),
  );
  const [items, setItems] = useState<TriageItem[] | null>(null);
  const [report, setReport] = useState<EvalReport | null>(null);
  const [redteam, setRedteam] = useState<RedTeamReport | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sampleLoaded, setSampleLoaded] = useState(false);
  const [dark, setDark] = useState(false);
  const [threshold, setThreshold] = useState(DEFAULT_HUMAN_THRESHOLD);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Re-split the queue at the chosen handoff threshold — no re-running needed.
  const displayItems = useMemo(
    () => (items ? items.map((it) => applyThreshold(it, threshold)) : null),
    [items, threshold],
  );
  const reviewCount = displayItems?.filter(
    (i) => i.result.decision.needs_human,
  ).length;

  // Pick up the saved preference (or the OS setting) on first load.
  useEffect(() => {
    const stored = localStorage.getItem("theme");
    const isDark =
      stored === "dark" ||
      (stored === null &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  function toggleTheme() {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("theme", next ? "dark" : "light");
      return next;
    });
  }

  async function importMessagesFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-importing the same file
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) {
        throw new Error("File must contain a JSON array of messages.");
      }
      // Accept an array of strings or of { message } / { id, message } objects.
      const normalized = parsed.map((m: unknown) =>
        typeof m === "string" ? { message: m } : m,
      );
      setMessagesText(JSON.stringify(normalized, null, 2));
      setError(null);
    } catch (err) {
      setError(`Import failed: ${errMsg(err)}`);
    }
  }

  function loadSample() {
    setItems(sampleResults);
    setError(null);
    setSampleLoaded(true);
    setView("queue");
  }

  async function runTriage() {
    setBusy("triage");
    setError(null);
    try {
      const messages = JSON.parse(messagesText);
      if (!Array.isArray(messages)) throw new Error("Messages must be a JSON array.");
      const data = await postJSON("/api/triage", { messages });
      setItems(data.items);
      setSampleLoaded(false);
      setView("queue");
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function runEval() {
    setBusy("eval");
    setError(null);
    try {
      const messages = JSON.parse(messagesText);
      const gold = JSON.parse(goldText);
      const data = await postJSON("/api/eval", { messages, gold });
      setItems(data.items);
      setReport(data.report);
      setSampleLoaded(false);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function runRedTeam() {
    setBusy("redteam");
    setError(null);
    try {
      const data = await postJSON("/api/redteam", {});
      setRedteam(data.report);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <header className="mb-8 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground shadow-sm">
              ▲
            </span>
            <h1 className="text-2xl font-semibold tracking-tight">Sieve</h1>
            {sampleLoaded && <Badge variant="secondary">sample run</Badge>}
          </div>
          <button
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="rounded-md border px-2.5 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            {dark ? " Light" : " Dark"}
          </button>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Structured, cited triage decisions for a batch of customer messages —
          with a separate lane for the cases that need a human.
        </p>
      </header>

      <section className="mb-6 space-y-3 rounded-xl border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          Messages (JSON array)
        </div>
        <textarea
          value={messagesText}
          onChange={(e) => setMessagesText(e.target.value)}
          spellCheck={false}
          className="h-32 w-full resize-y rounded-md border bg-transparent p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-primary/40"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={runTriage} disabled={busy !== null}>
            {busy === "triage" ? "Triaging…" : "Run triage (live)"}
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy !== null}
          >
            Import JSON file
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={importMessagesFile}
            className="hidden"
          />
          <Button variant="secondary" onClick={loadSample} disabled={busy !== null}>
            Load sample results
          </Button>
          <span className="text-xs text-muted-foreground">
            Live runs call Gemini and are subject to free-tier rate limits.
          </span>
        </div>
      </section>

      {error && (
        <div className="mb-6 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <nav className="mb-6 inline-flex gap-1 rounded-lg border bg-muted/40 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setView(t.key)}
            className={`rounded-md px-4 py-1.5 text-sm transition-colors ${
              view === t.key
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {displayItems && view !== "eval" && (
        <div className="mb-6 rounded-xl border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Human-handoff threshold
            </div>
            <span className="text-xs text-muted-foreground">
              {reviewCount} of {displayItems.length} routed to a human
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <span className="w-8 text-xs tabular-nums text-muted-foreground">0%</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(threshold * 100)}
              onChange={(e) => setThreshold(Number(e.target.value) / 100)}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-muted accent-primary"
              aria-label="Human-handoff confidence threshold"
            />
            <span className="w-9 text-xs tabular-nums text-muted-foreground">100%</span>
            <span className="w-12 text-right text-sm font-semibold tabular-nums text-primary">
              {Math.round(threshold * 100)}%
            </span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Tickets whose confidence falls below this are routed to a human.
            Adjusting it re-splits the queue instantly — no re-running.
          </p>
        </div>
      )}

      {view === "queue" &&
        (displayItems ? (
          <QueueView items={displayItems} />
        ) : (
          <EmptyState />
        ))}

      {view === "dashboard" &&
        (displayItems ? (
          <TrustDashboard items={displayItems} />
        ) : (
          <EmptyState />
        ))}

      {view === "eval" && (
        <EvalPanel
          goldText={goldText}
          onGoldChange={setGoldText}
          onRunEval={runEval}
          onRunRedTeam={runRedTeam}
          report={report}
          redteam={redteam}
          busy={busy}
        />
      )}
    </main>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
      No results yet. Click <span className="font-medium">Load sample results</span> to
      explore the UI, or <span className="font-medium">Run triage (live)</span> to classify
      the messages above.
    </div>
  );
}
