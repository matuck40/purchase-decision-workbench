import { describe, expect, test } from "vitest";
import type { Option, PurchaseRequest } from "./model";
import { assess, breakEvenMonths, requestGaps, totalCost } from "./policy";
import { seedRequests } from "./seed";

const TODAY = "2027-01-04";
const seed = (id: string) => seedRequests(TODAY).find((r) => r.id === id)!;
const pick = (r: PurchaseRequest, id: string) => r.options.find((o) => o.id === id)!;
/** Assess one seeded option after changing the request and/or the option. */
const run = (id: string, optionId: string, r: Partial<PurchaseRequest> = {}, o: Partial<Option> = {}) => {
  const request = { ...seed(id), ...r };
  return assess(request, { ...pick(request, optionId), ...o }, TODAY);
};

describe("approval limit", () => {
  test.each([
    [999, "manager"],
    [999.01, "finance"],
    [0.01, "manager"],
  ])("$%d goes to %s", (price, route) => {
    expect(run("headsets", "east", { budget: 5000 }, { price }).route).toBe(route);
  });

  test.each([0, -5, NaN, Infinity])("cost %d is invalid and blocks approval", (price) => {
    expect(run("headsets", "east", {}, { price }).route).toBe("blocked");
  });
});

describe("requirements", () => {
  test("arriving on the needed-by date is on time; one day later is not", () => {
    expect(run("headsets", "east", {}, { deliveryDays: 7 }).unmet).toEqual([]);
    const late = run("headsets", "east", {}, { deliveryDays: 8 });
    expect(late.unmet).toEqual(["Arrives 1 day late"]);
    expect(late.route).toBe("finance");
  });

  test("exactly on budget passes; one cent over goes to Finance", () => {
    expect(run("headsets", "east", { budget: 300 }).unmet).toEqual([]);
    const over = run("headsets", "east", { budget: 299.99 });
    expect(over.unmet).toEqual(["$0.01 over budget"]);
    expect(over.route).toBe("finance");
  });

  test("unknown delivery blocks instead of being assumed on time", () => {
    expect(run("headsets", "east", {}, { deliveryDays: null }).route).toBe("blocked");
  });
});

describe("seeded cases", () => {
  test("equipment: North is a week late, South meets every requirement", () => {
    expect(run("equipment", "north").unmet).toEqual(["Arrives 7 days late"]);
    expect(run("equipment", "south").unmet).toEqual([]);
    expect(run("equipment", "south").route).toBe("finance");
  });

  test("workshop: Loft misses step-free access and is flagged as non-cancellable", () => {
    const loft = run("workshop", "loft");
    expect(loft.unmet).toEqual(["Not step-free"]);
    expect(loft.cautions).toEqual(["Cannot be cancelled"]);
    expect(run("workshop", "central").unmet).toEqual([]);
  });

  test("workshop: unknown access is a gap only when step-free is required", () => {
    expect(run("workshop", "central", {}, { stepFree: "unknown" }).route).toBe("blocked");
    expect(run("workshop", "central", { stepFreeRequired: "no" }, { stepFree: "unknown" }).route).toBe("finance");
  });

  test("subscription: both unknowns block both options", () => {
    expect(requestGaps(seed("subscription"))).toHaveLength(2);
    expect(run("subscription", "starter").route).toBe("blocked");
    expect(run("subscription", "flexible").route).toBe("blocked");
  });

  test("an unknown budget or price blocks approval", () => {
    expect(run("headsets", "east", { budget: null }).gaps).toEqual(["What is the budget?"]);
    expect(run("headsets", "east", {}, { price: null }).gaps).toEqual(["What does East cost?"]);
  });

  test("whitespace is not a business need", () => {
    expect(run("headsets", "east", { businessNeed: "   " }).route).toBe("blocked");
  });
});

describe("recurring cost", () => {
  const known = { businessNeed: "Schedule posts", toolOverlap: "None" };

  test("options are compared over the same 12 months", () => {
    const r = seed("subscription");
    expect(totalCost(pick(r, "starter"))).toBe(900);
    expect(totalCost(pick(r, "flexible"))).toBe(1200);
    expect(run("subscription", "flexible", known).unmet).toEqual(["$300 over budget"]);
  });

  test("recurring spend goes to Finance however small, in any category", () => {
    expect(run("subscription", "flexible", known, { price: 1 }).route).toBe("finance");
    expect(run("headsets", "east", {}, { price: 1, billing: "monthly" }).route).toBe("finance");
  });

  test("monthly and annual plans cost the same at nine months", () => {
    expect(breakEvenMonths(100, 900)).toBe(9);
    expect(breakEvenMonths(100, 1200)).toBe(12);
    expect(breakEvenMonths(100, 1300)).toBeNull(); // never within the 12 months
  });
});
