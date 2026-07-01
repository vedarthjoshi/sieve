import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const surfaces = [
  {
    title: "Queue",
    description:
      "Message cards with category and priority chips, a confidence bar, and evidence spans highlighted inline. A separate lane for cases that need a human.",
  },
  {
    title: "Trust dashboard",
    description:
      "Throughput, auto-handled vs escalated, a confidence histogram, injections caught, and average cost + latency.",
  },
  {
    title: "Eval panel",
    description:
      "Paste labeled JSON, run, and read agreement, a confusion matrix, cost/latency, and the risk-coverage analysis.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-12 px-6 py-24">
      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">Triage Desk</h1>
          <Badge>scaffold</Badge>
        </div>
        <p className="max-w-2xl text-balance text-muted-foreground">
          Read a batch of raw customer messages and emit a structured triage
          decision for each — reliable enough to run almost unsupervised.
          Knowing when to hand off to a human is a feature, not a failure.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        {surfaces.map((s) => (
          <Card key={s.title}>
            <CardHeader>
              <CardTitle className="text-base">{s.title}</CardTitle>
              <CardDescription>{s.description}</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Coming in a later task.
            </CardContent>
          </Card>
        ))}
      </section>

      <footer className="flex items-center gap-4">
        <Button disabled>Load messages</Button>
        <span className="text-sm text-muted-foreground">
          Toolchain wired. Triage engine lands in Task 02.
        </span>
      </footer>
    </main>
  );
}
