import { localDate } from "./dates";
import type { Actor, HistoryEvent, Option, PurchaseRequest, Snapshot } from "./model";
import { assess, formatUsd, requestGaps } from "./policy";

export type Decision = {
  actor: Actor;
  kind: "approve" | "decline" | "clarify";
  optionId: string | null;
  reason: string;
  coverPlan: string; // how the team copes with an unmet requirement
};

export type Result = { ok: true; request: PurchaseRequest } | { ok: false; errors: string[] };

const fail = (...errors: string[]): Result => ({ ok: false, errors });

/** Newest first, so the screen shows the latest event at the top. */
function record(r: PurchaseRequest, now: Date, event: Omit<HistoryEvent, "id" | "at">): HistoryEvent[] {
  return [{ id: `${r.id}-${r.history.length + 1}`, at: now.toISOString(), ...event }, ...r.history];
}

export function decide(r: PurchaseRequest, d: Decision, now: Date): Result {
  const stage = d.actor === "manager" ? "open" : "finance";
  if (r.status !== stage) return fail("This request is not waiting for this decision.");

  const reason = d.reason.trim();
  const errors = reason ? [] : ["Write a reason."];

  if (d.kind !== "approve") {
    if (errors.length) return fail(...errors);
    const declined = d.kind === "decline";
    return {
      ok: true,
      request: {
        ...r,
        status: declined ? "declined" : "clarification",
        selection: null,
        history: record(r, now, { actor: d.actor, action: declined ? "Declined" : "Asked for clarification", reason }),
      },
    };
  }

  // Finance rules on what the manager selected; it does not pick another option.
  const optionId = d.actor === "finance" ? r.selection?.optionId : d.optionId;
  const option = r.options.find((o) => o.id === optionId);
  if (!option) return fail("Select an option to approve.", ...errors);

  const result = assess(r, option, localDate(now));
  // A plan only counts for a requirement this option misses.
  const written = d.actor === "finance" ? r.selection?.coverPlan : d.coverPlan;
  const coverPlan = result.unmet.length ? (written?.trim() ?? "") : "";
  if (result.gaps.length || result.cost === null || r.budget === null) {
    return fail("Approval needs the missing information first.", ...errors);
  }
  if (d.actor === "manager" && result.unmet.length && !coverPlan) {
    errors.push("Explain how the team will manage the missed requirement.");
  }
  if (d.actor === "finance") {
    // Time passes while Finance waits: the manager's plan covered what was missed on that day.
    const sent = r.history.find((e) => e.snapshot)?.snapshot?.unmet ?? [];
    if (result.unmet.length && result.unmet.join() !== sent.join()) {
      errors.push(`This changed since it was sent to you. ${option.supplier}: ${result.unmet.join(", ").toLowerCase()}. Ask the manager to clarify.`);
    }
  }
  if (errors.length) return fail(...errors);

  const snapshot: Snapshot = {
    supplier: option.supplier, cost: result.cost, budget: r.budget, neededBy: r.neededBy, unmet: result.unmet,
  };
  const escalate = d.actor === "manager" && result.route === "finance";
  return {
    ok: true,
    request: {
      ...r,
      status: escalate ? "finance" : "approved",
      selection: d.actor === "finance" ? r.selection : { optionId: option.id, reason, coverPlan },
      history: record(r, now, {
        actor: d.actor,
        action: escalate ? "Sent to Finance" : "Approved",
        reason,
        ...(coverPlan && { coverPlan }),
        snapshot,
      }),
    },
  };
}

/** Return a waiting or decided request to the manager. */
export function reopen(r: PurchaseRequest, note: string, now: Date): Result {
  if (r.status === "open") return fail("This request is already open.");
  if (!note.trim()) return fail("Write what changed or what you learned.");
  const answering = r.status === "clarification";
  if (answering && requestGaps(r).length) return fail("Edit the request to fill in the missing information first.");
  return {
    ok: true,
    request: {
      ...r, status: "open", selection: null,
      history: record(r, now, { actor: "manager", action: answering ? "Clarified" : "Reopened", reason: note.trim() }),
    },
  };
}

type Field<T> = [label: string, value: (item: T) => string];

const REQUIREMENTS: Field<PurchaseRequest>[] = [
  ["Type", (r) => r.category],
  ["Business need", (r) => r.businessNeed],
  ["Budget", (r) => formatUsd(r.budget)],
  ["Needed by", (r) => r.neededBy],
  ["Participant needs", (r) => r.participantNeeds],
  ["Step-free access needed", (r) => r.stepFreeRequired],
  ["Tool overlap", (r) => r.toolOverlap],
];
const OPTION_FACTS: Field<Option>[] = [
  ["supplier", (o) => o.supplier],
  ["price", (o) => formatUsd(o.price)],
  ["billing", (o) => o.billing],
  ["delivery days", (o) => (o.deliveryDays === null ? "" : String(o.deliveryDays))],
  ["step-free", (o) => o.stepFree],
  ["cancellable", (o) => o.cancellable],
  ["terms", (o) => o.terms],
];

function diff<T>(fields: Field<T>[], before: T, after: T, prefix = ""): string[] {
  return fields.flatMap(([label, value]) => {
    const [a, b] = [value(before), value(after)];
    return a === b ? [] : [`${prefix}${label}: ${a || "not stated"} → ${b || "not stated"}`];
  });
}

/** Save an edited request, reopening the decision when what it relied on has changed. */
export function applyEdit(before: PurchaseRequest, edited: PurchaseRequest, now: Date): PurchaseRequest {
  const selectedId = before.selection?.optionId;
  const material = diff(REQUIREMENTS, before, edited);
  const minor = diff([["Title", (r) => r.title], ["Requester", (r) => r.requester]], before, edited);

  for (const id of new Set([...before.options, ...edited.options].map((o) => o.id))) {
    const old = before.options.find((o) => o.id === id);
    const next = edited.options.find((o) => o.id === id);
    const changes =
      old && next ? diff(OPTION_FACTS, old, next, `${old.supplier} `)
      : old ? [`${old.supplier} removed`]
      : [`${next!.supplier} added`];
    // With nothing selected yet, any option may matter to the next decision.
    (!selectedId || id === selectedId ? material : minor).push(...changes);
  }
  if (!material.length && !minor.length) return before;

  // Workflow fields always come from the stored request, never from the form.
  const next = { ...edited, status: before.status, selection: before.selection };
  const reason = [...material, ...minor].join("; ");
  // Only filling in the last missing fact answers a clarification. Other questions need a written answer.
  const answered = requestGaps(before).length > 0 && requestGaps(next).length === 0;
  const stillWaiting = before.status === "clarification" && !answered;
  if (before.status === "open" || !material.length || stillWaiting) {
    return { ...next, history: record(before, now, { actor: "manager", action: "Edited", reason }) };
  }
  const action = before.status === "clarification" ? "Clarified" : "Reopened by an edit";
  return { ...next, status: "open", selection: null, history: record(before, now, { actor: "manager", action, reason }) };
}
