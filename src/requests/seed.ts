import { addDays } from "./dates";
import type { Option, PurchaseRequest } from "./model";

const option = (o: Partial<Option> & Pick<Option, "id" | "supplier" | "price">): Option => ({
  billing: "one-time",
  deliveryDays: null,
  stepFree: "unknown",
  cancellable: "unknown",
  terms: "",
  ...o,
});

const base = {
  participantNeeds: "",
  stepFreeRequired: "unknown",
  toolOverlap: "",
  status: "open",
  selection: null,
  history: [],
} as const;

/** Fictional demo data. Dates count from the day it is loaded. */
export function seedRequests(today: string): PurchaseRequest[] {
  return [
    {
      ...base,
      history: [],
      id: "equipment",
      title: "Equipment for a new starter",
      requester: "Delivery team lead",
      category: "equipment",
      businessNeed: "A new starter needs working equipment on their first day.",
      budget: 1300,
      neededBy: addDays(today, 7),
      options: [
        option({ id: "north", supplier: "North", price: 1050, deliveryDays: 14, terms: "12-month warranty" }),
        option({ id: "south", supplier: "South", price: 1250, deliveryDays: 3, terms: "24-month warranty" }),
      ],
    },
    {
      ...base,
      history: [],
      id: "workshop",
      title: "Venue for a client workshop",
      requester: "Client services lead",
      category: "event",
      businessNeed: "Host a planned client workshop in person.",
      budget: 2000,
      neededBy: addDays(today, 10),
      participantNeeds: "12 clients attending. One uses a wheelchair, so the venue must be step-free.",
      stepFreeRequired: "yes",
      options: [
        option({
          id: "central", supplier: "Venue Central", price: 1700, stepFree: "yes",
          cancellable: "yes", terms: "Cancellable until two days before",
        }),
        option({
          id: "loft", supplier: "Loft", price: 1400, stepFree: "no",
          cancellable: "no", terms: "Stairs only; non-refundable booking",
        }),
      ],
    },
    {
      ...base,
      history: [],
      id: "subscription",
      title: "Annual software subscription",
      requester: "Marketing team lead",
      category: "subscription",
      businessNeed: "",
      budget: 900,
      neededBy: "",
      options: [
        option({
          id: "starter", supplier: "Starter", price: 900, billing: "annual",
          cancellable: "no", terms: "Annual plan only",
        }),
        option({
          id: "flexible", supplier: "Flexible", price: 100, billing: "monthly",
          cancellable: "yes", terms: "Can be cancelled monthly",
        }),
      ],
    },
    {
      ...base,
      history: [],
      id: "headsets",
      title: "Replacement headsets for support",
      requester: "Support team lead",
      category: "equipment",
      businessNeed: "Two headsets broke and the support team shares one spare for client calls.",
      budget: 350,
      neededBy: addDays(today, 7),
      options: [
        option({ id: "east", supplier: "East", price: 300, deliveryDays: 4, terms: "12-month warranty" }),
        option({ id: "west", supplier: "West", price: 340, deliveryDays: 2, terms: "24-month warranty" }),
      ],
    },
  ];
}
