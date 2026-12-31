// The vocabulary of the app. No React, storage or browser code here.

export type Category = "equipment" | "event" | "subscription";
export type Billing = "one-time" | "monthly" | "annual";
// "unknown" is a real answer: it is never treated as yes or no.
export type Answer = "yes" | "no" | "unknown";

export type Option = {
  id: string;
  supplier: string;
  price: number | null; // USD per billing period, delivery included; null = not known yet
  billing: Billing;
  deliveryDays: number | null; // null = not stated
  stepFree: Answer;
  cancellable: Answer;
  terms: string;
};

export type Status = "open" | "clarification" | "finance" | "approved" | "declined";
export type Actor = "manager" | "finance";

/** The figures a decision was based on, frozen so later edits cannot rewrite them. */
export type Snapshot = {
  supplier: string;
  cost: number;
  budget: number;
  neededBy: string;
  unmet: string[];
};

export type HistoryEvent = {
  id: string;
  at: string; // ISO date and time
  actor: Actor;
  action: string;
  reason: string;
  coverPlan?: string;
  snapshot?: Snapshot;
};

/** What the manager chose. Only present while with Finance or approved. */
export type Selection = { optionId: string; reason: string; coverPlan: string };

export type PurchaseRequest = {
  id: string;
  title: string;
  requester: string;
  category: Category;
  businessNeed: string; // "" = not known yet
  budget: number | null; // null = not known yet
  neededBy: string; // YYYY-MM-DD, "" = not known yet
  participantNeeds: string; // events only
  stepFreeRequired: Answer; // events only
  toolOverlap: string; // subscriptions only
  options: Option[];
  status: Status;
  selection: Selection | null;
  history: HistoryEvent[];
};
