import { toSegments } from "@/lib/triage/evidence";
import type { Evidence } from "@/lib/triage/schema";

/** Renders the message text with evidence spans highlighted inline. */
export function EvidenceText({
  text,
  evidence,
}: {
  text: string;
  evidence: Evidence[];
}) {
  const segments = toSegments(text, evidence);
  return (
    <p className="text-sm leading-relaxed text-foreground/90">
      {segments.map((s, i) =>
        s.highlighted ? (
          <mark
            key={i}
            className="rounded-sm bg-primary/15 px-0.5 text-foreground"
          >
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </p>
  );
}
