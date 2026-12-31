import { describe, expect, test } from "vitest";
import { emptyDraft, parseDraft, parseUsd, toDraft } from "./form";
import { seedRequests } from "./seed";
import { parseSaved, serialize } from "./storage";
import { decide } from "./workflow";

const seeds = seedRequests("2027-01-04");

describe("amounts", () => {
  test.each([["999", 999], ["$1,250.50", 1250.5], [" 0.01 ", 0.01]])("%s is accepted", (text, value) => {
    expect(parseUsd(text)).toBe(value);
  });
  test.each(["", "0", "-5", "abc", "1.050,00", "12,50", "1e3", "10.999", "Infinity"])("%j is rejected", (text) => {
    expect(parseUsd(text)).toBeNull();
  });
});

describe("form", () => {
  test("a seeded request survives the trip through the form unchanged", () => {
    for (const r of seeds) expect(parseDraft(toDraft(r), r, "x")).toEqual({ ok: true, request: r });
  });
  test("an empty form reports each required field", () => {
    const result = parseDraft(emptyDraft(), null, "x");
    expect(result.ok ? [] : Object.keys(result.errors)).toEqual([
      "title", "requester", "option-1.supplier", "option-2.supplier",
    ]);
  });
});

describe("unknown and hidden fields", () => {
  const draft = toDraft(seeds[0]);
  test("a blank budget or price is saved as unknown; a bad one is refused", () => {
    const blank = parseDraft({ ...draft, budget: " ", options: [{ ...draft.options[0], price: "" }] }, null, "x");
    expect(blank.ok && [blank.request.budget, blank.request.options[0].price]).toEqual([null, null]);
    expect(blank.ok && parseSaved(serialize([blank.request]))).toEqual(blank.ok && [blank.request]);
    expect(parseDraft({ ...draft, budget: "0" }, null, "x").ok).toBe(false);
  });
  test("a delivery value hidden by the request type cannot block saving", () => {
    const options = [{ ...draft.options[0], deliveryDays: "2 weeks" }];
    expect(parseDraft({ ...draft, options }, null, "x").ok).toBe(false);
    expect(parseDraft({ ...draft, category: "event", options }, null, "x").ok).toBe(true);
  });
});

describe("saved data", () => {
  test("seeds and decided requests survive a save and load", () => {
    const result = decide(seeds[3], { actor: "manager", kind: "approve", optionId: "east", reason: "Fine.", coverPlan: "" }, new Date());
    if (!result.ok) throw new Error("setup failed");
    const all = [...seeds, result.request];
    expect(parseSaved(serialize(all))).toEqual(all);
  });
  test.each([
    ["broken JSON", "{"],
    ["another version", '{"version":2,"requests":[]}'],
    ["approved without a selection", serialize([{ ...seeds[0], status: "approved" }])],
    ["an invalid price", serialize([{ ...seeds[0], options: [{ ...seeds[0].options[0], price: -1 }] }])],
  ])("%s is refused", (_, text) => expect(parseSaved(text)).toBeNull());
});
