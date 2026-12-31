import { describe, expect, test } from "vitest";
import type { PurchaseRequest } from "./model";
import { seedRequests } from "./seed";
import { applyEdit, decide, reopen, type Decision } from "./workflow";

const NOW = new Date(2027, 0, 4, 10);
const seed = (id: string) => seedRequests("2027-01-04").find((r) => r.id === id)!;
const REASON = "Meets the date and has the longer warranty.";

const input = (d: Partial<Decision>): Decision => ({
  actor: "manager", kind: "approve", optionId: null, reason: REASON, coverPlan: "", ...d,
});
/** Decide and insist that it worked. */
const ok = (r: PurchaseRequest, d: Partial<Decision>, now = NOW) => {
  const result = decide(r, input(d), now);
  if (!result.ok) throw new Error(result.errors.join("; "));
  return result.request;
};
const errors = (r: PurchaseRequest, d: Partial<Decision>, now = NOW) => {
  const result = decide(r, input(d), now);
  return result.ok ? [] : result.errors;
};
const withPrice = (r: PurchaseRequest, optionId: string, price: number) => ({
  ...r, options: r.options.map((o) => (o.id === optionId ? { ...o, price } : o)),
});

describe("deciding", () => {
  test("the manager approves a small clear purchase alone", () => {
    const r = ok(seed("headsets"), { optionId: "east" });
    expect(r.status).toBe("approved");
    expect(r.history[0]).toMatchObject({ actor: "manager", reason: REASON, snapshot: { supplier: "East", cost: 300 } });
  });

  test("an exception waits for Finance, who then approves it", () => {
    const sent = ok(seed("equipment"), { optionId: "south" });
    expect(sent.status).toBe("finance");
    const approved = ok(sent, { actor: "finance", reason: "Worth $200 to be on time." });
    expect(approved.status).toBe("approved");
    expect(approved.history.map((e) => e.actor)).toEqual(["finance", "manager"]);
  });

  test("a late option needs a cover plan as well as a reason", () => {
    expect(errors(seed("equipment"), { optionId: "north" })).toHaveLength(1);
    expect(ok(seed("equipment"), { optionId: "north", coverPlan: "Lend a spare laptop for a week." }).status).toBe("finance");
  });

  test("missing information blocks approval but not clarification", () => {
    expect(errors(seed("subscription"), { optionId: "starter" })).not.toEqual([]);
    expect(ok(seed("subscription"), { kind: "clarify" }).status).toBe("clarification");
  });

  test("a reason is always required, and so is an option when approving", () => {
    expect(errors(seed("headsets"), { optionId: "east", reason: "  " })).toHaveLength(1);
    expect(errors(seed("headsets"), { kind: "decline", reason: "" })).toHaveLength(1);
    expect(errors(seed("headsets"), {})).toHaveLength(1);
  });

  test("each actor can only act at their own stage", () => {
    expect(errors(seed("headsets"), { actor: "finance", optionId: "east" })).not.toEqual([]);
    const sent = ok(seed("equipment"), { optionId: "south" });
    expect(errors(sent, { actor: "manager", optionId: "south" })).not.toEqual([]);
    const waiting = ok(seed("subscription"), { kind: "clarify" });
    expect(errors(waiting, { optionId: "starter" })).not.toEqual([]);
  });

  test("a plan written for another option is not recorded", () => {
    const sent = ok(seed("equipment"), { optionId: "south", coverPlan: "Lend a laptop until North arrives." });
    expect(sent.selection?.coverPlan).toBe("");
    expect(sent.history[0].coverPlan).toBeUndefined();
  });

  test("a plan does not cover a delay that grew while Finance waited", () => {
    const sent = ok(seed("equipment"), { optionId: "north", coverPlan: "Lend a laptop for 7 days." });
    expect(ok(sent, { actor: "finance" }).status).toBe("approved");
    expect(errors(sent, { actor: "finance" }, new Date(2027, 0, 24, 10))).toHaveLength(1);
  });

  test("Finance cannot approve an option that became late while it waited", () => {
    const sent = ok(seed("equipment"), { optionId: "south" });
    expect(errors(sent, { actor: "finance" }, new Date(2027, 0, 9, 10))).toHaveLength(1);
  });
});

describe("editing", () => {
  test("a new price on the selected option reopens an approval and keeps the old figures", () => {
    const approved = ok(seed("headsets"), { optionId: "east" });
    const r = applyEdit(approved, withPrice(approved, "east", 320), NOW);
    expect(r.status).toBe("open");
    expect(r.selection).toBeNull();
    expect(r.history[0].reason).toContain("East price: $300 → $320");
    expect(r.history[1].snapshot?.cost).toBe(300);
  });

  test("a changed requirement or a removed selected option also reopens", () => {
    const approved = ok(seed("headsets"), { optionId: "east" });
    expect(applyEdit(approved, { ...approved, budget: 100 }, NOW).status).toBe("open");
    expect(applyEdit(approved, { ...approved, options: approved.options.slice(1) }, NOW).status).toBe("open");
  });

  test.each<[string, Partial<PurchaseRequest>, object]>([
    ["supplier", {}, { supplier: "Eastern" }],
    ["terms", {}, { terms: "No warranty" }],
    ["delivery", {}, { deliveryDays: 5 }],
    ["unknown price", {}, { price: null }],
    ["date", { neededBy: "2027-02-01" }, {}],
    ["business need", { businessNeed: "Something else" }, {}],
  ])("a changed %s reopens approved, Finance-stage and declined requests", (_, change, optionChange) => {
    const edit = (r: PurchaseRequest) =>
      applyEdit(r, { ...r, ...change, options: r.options.map((o) => (o.id === "east" ? { ...o, ...optionChange } : o)) }, NOW).status;
    const overLimit = { ...withPrice(seed("headsets"), "east", 1200), budget: 2000 };
    const states = [ok(seed("headsets"), { optionId: "east" }), ok(overLimit, { optionId: "east" }), ok(seed("headsets"), { kind: "decline" })];
    expect(states.map((r) => r.status)).toEqual(["approved", "finance", "declined"]);
    expect(states.map(edit)).toEqual(["open", "open", "open"]);
  });

  test("an edit that answers no missing fact does not count as the clarification", () => {
    const waiting = ok(seed("headsets"), { kind: "clarify", reason: "Is one spare enough?" });
    const r = applyEdit(waiting, withPrice(waiting, "west", 330), NOW);
    expect([r.status, r.history[0].action]).toEqual(["clarification", "Edited"]);
    const answered = reopen(r, "No, two are needed.", NOW);
    expect(answered.ok && answered.request.status).toBe("open");
  });

  test("a title or an unselected option does not reopen", () => {
    const approved = ok(seed("headsets"), { optionId: "east" });
    expect(applyEdit(approved, { ...approved, title: "Headsets" }, NOW).status).toBe("approved");
    expect(applyEdit(approved, withPrice(approved, "west", 1), NOW).status).toBe("approved");
  });

  test("saving without changes adds no history", () => {
    const r = seed("headsets");
    expect(applyEdit(r, { ...r }, NOW)).toEqual(r);
  });

  test("a clarification stays open until every missing answer is there", () => {
    const waiting = ok(seed("subscription"), { kind: "clarify" });
    const half = applyEdit(waiting, { ...waiting, businessNeed: "Schedule client posts" }, NOW);
    expect(half.status).toBe("clarification");
    expect(applyEdit(half, { ...half, toolOverlap: "None" }, NOW).status).toBe("open");
  });

  test("a decided request can be reopened with a reason", () => {
    const approved = ok(seed("headsets"), { optionId: "east" });
    expect(reopen(approved, "", NOW).ok).toBe(false);
    const result = reopen(approved, "Supplier cancelled the order.", NOW);
    expect(result.ok && result.request.status).toBe("open");
  });
});
