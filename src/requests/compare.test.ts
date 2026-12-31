import { expect, test } from "vitest";
import { compareOptions } from "./compare";
import { seedRequests } from "./seed";

const TODAY = "2027-01-04";
const lines = (id: string) => compareOptions(seedRequests(TODAY).find((r) => r.id === id)!, TODAY);

test("the cheaper late option is named, with its saving and its problem", () => {
  expect(lines("equipment")).toEqual([
    "South is the lowest-cost option that meets every stated requirement.",
    "North costs $200 less, but: arrives 7 days late.",
  ]);
});

test("an unclear request gets no preferred option, only the cost horizon", () => {
  const text = lines("subscription");
  expect(text).toHaveLength(2);
  expect(text[0]).toContain("no option can be justified yet");
  expect(text[1]).toContain("less than 9 months, Flexible costs less than Starter");
});

test("a tie on cost is stated", () => {
  const r = seedRequests(TODAY)[3];
  const tied = { ...r, options: r.options.map((o) => ({ ...o, price: 300 })) };
  expect(compareOptions(tied, TODAY)[1]).toBe("West costs the same and also meets every requirement. Compare delivery and terms.");
});
