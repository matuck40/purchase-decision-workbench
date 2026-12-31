import { useState } from "react";
import type { PurchaseRequest } from "@/requests/model";
import { formatUsd } from "@/requests/policy";
import { Comparison } from "./Comparison";
import { DecisionPanel } from "./DecisionPanel";
import { Button, formatDate, StatusBadge } from "./ui";

export function RequestDetail({ request: r, today, onChange, onEdit }: {
  request: PurchaseRequest; today: string; onChange: (r: PurchaseRequest) => void; onEdit: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const chosenId = r.status === "open" ? picked : (r.selection?.optionId ?? null);

  const facts: [string, string][] = [
    ["Business need", r.businessNeed],
    ["Budget", r.budget === null ? "" : formatUsd(r.budget)],
    [r.category === "event" ? "Event date" : "Needed by", r.neededBy && formatDate(r.neededBy)],
  ];
  if (r.category === "event") {
    facts.push(["Participant needs", r.participantNeeds]);
    facts.push(["Step-free access needed", r.stepFreeRequired === "unknown" ? "" : r.stepFreeRequired === "yes" ? "Yes" : "No"]);
  }
  if (r.category === "subscription") facts.push(["Overlap with current tools", r.toolOverlap]);

  return (
    <article className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <StatusBadge status={r.status} />
          <h2 id="detail-heading" tabIndex={-1} className="mt-2 text-2xl font-semibold wrap-anywhere">{r.title}</h2>
          <p className="text-slate-600">Requested by {r.requester}</p>
        </div>
        <Button onClick={onEdit}>Edit request</Button>
      </header>

      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="whitespace-pre-wrap wrap-anywhere">
              {value || <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-950">Not known yet</span>}
            </dd>
          </div>
        ))}
      </dl>

      <Comparison request={r} today={today} chosenId={chosenId} onChoose={r.status === "open" ? setPicked : null} />
      <DecisionPanel request={r} today={today} chosenId={chosenId} onChange={onChange} onEdit={onEdit} />

      <section aria-labelledby="history-heading">
        <h3 id="history-heading" className="text-xl font-semibold">History</h3>
        {r.history.length === 0 && <p className="mt-2 text-slate-600">Nothing recorded yet.</p>}
        <ol className="mt-3 space-y-4">
          {r.history.map((e) => (
            <li key={e.id} className="border-t border-slate-300 pt-3 wrap-anywhere">
              <p>
                <strong>{e.action}</strong> by {e.actor === "finance" ? "Finance (simulated)" : "Manager"}{" "}
                <time dateTime={e.at} className="text-sm text-slate-600">{new Date(e.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time>
              </p>
              {e.snapshot && (
                <p className="text-sm">
                  {e.snapshot.supplier} at {formatUsd(e.snapshot.cost)}, against a budget of {formatUsd(e.snapshot.budget)}
                  {e.snapshot.unmet.length > 0 && `. Missed requirement: ${e.snapshot.unmet.join(", ")}`}
                </p>
              )}
              <p className="whitespace-pre-wrap">{e.reason}</p>
              {e.coverPlan && <p className="whitespace-pre-wrap">Plan: {e.coverPlan}</p>}
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
