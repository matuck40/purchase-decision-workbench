import { isDate } from "./dates";
import type { Answer, Billing, Category, Option, PurchaseRequest } from "./model";
import { isValidCost } from "./policy";

// Form fields hold exactly what was typed; only parseDraft turns them into a request.
export type OptionDraft = {
  id: string; supplier: string; price: string; billing: Billing; deliveryDays: string;
  stepFree: Answer; cancellable: Answer; terms: string;
};
export type Draft = {
  title: string; requester: string; category: Category; businessNeed: string; budget: string; neededBy: string;
  participantNeeds: string; stepFreeRequired: Answer; toolOverlap: string; options: OptionDraft[];
};
export type FormErrors = Record<string, string>;

export const emptyOption = (id: string): OptionDraft => ({
  id, supplier: "", price: "", billing: "one-time", deliveryDays: "", stepFree: "unknown", cancellable: "unknown", terms: "",
});

export const emptyDraft = (): Draft => ({
  title: "", requester: "", category: "equipment", businessNeed: "", budget: "", neededBy: "",
  participantNeeds: "", stepFreeRequired: "unknown", toolOverlap: "", options: [emptyOption("option-1"), emptyOption("option-2")],
});

export const toDraft = (r: PurchaseRequest): Draft => ({
  title: r.title, requester: r.requester, category: r.category, businessNeed: r.businessNeed, budget: String(r.budget ?? ""),
  neededBy: r.neededBy, participantNeeds: r.participantNeeds, stepFreeRequired: r.stepFreeRequired, toolOverlap: r.toolOverlap,
  options: r.options.map((o) => ({ ...o, price: String(o.price ?? ""), deliveryDays: o.deliveryDays === null ? "" : String(o.deliveryDays) })),
});

/** "1,250.50" or "$1250.5" → a number; anything ambiguous or not above zero → null. */
export function parseUsd(text: string): number | null {
  const clean = text.trim().replace(/^\$\s*/, "");
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(clean)) return null;
  const value = Number(clean.replaceAll(",", ""));
  return isValidCost(value) && value <= 10_000_000 ? value : null;
}

const COST_ERROR = "Enter an amount above zero, such as 1250 or 1,250.50, or leave blank if unknown.";

export type Parsed = { ok: true; request: PurchaseRequest } | { ok: false; errors: FormErrors };

/** Unknown facts may be saved blank. Malformed ones may not. */
export function parseDraft(d: Draft, base: PurchaseRequest | null, newId: string): Parsed {
  const errors: FormErrors = {};
  if (!d.title.trim()) errors.title = "Enter a title.";
  if (!d.requester.trim()) errors.requester = "Enter who is asking.";
  const budget = parseUsd(d.budget);
  if (d.budget.trim() && budget === null) errors.budget = COST_ERROR;
  if (d.neededBy && !isDate(d.neededBy)) errors.neededBy = "Enter a valid date.";
  if (!d.options.length) errors.options = "Add at least one option.";

  const options = d.options.map((o): Option => {
    const price = parseUsd(o.price);
    // Only equipment shows this field, so only equipment may be stopped by it.
    const days = d.category === "equipment" ? o.deliveryDays.trim() : "";
    if (!o.supplier.trim()) errors[`${o.id}.supplier`] = "Enter a supplier.";
    if (o.price.trim() && price === null) errors[`${o.id}.price`] = COST_ERROR;
    if (days && !/^\d{1,3}$/.test(days)) errors[`${o.id}.deliveryDays`] = "Enter whole days from 0 to 999, or leave blank if unknown.";
    return {
      id: o.id, supplier: o.supplier.trim(), price, billing: o.billing, deliveryDays: days ? Number(days) : null,
      stepFree: o.stepFree, cancellable: o.cancellable, terms: o.terms.trim(),
    };
  });

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    request: {
      id: base?.id ?? newId, status: base?.status ?? "open", selection: base?.selection ?? null, history: base?.history ?? [],
      title: d.title.trim(), requester: d.requester.trim(), category: d.category, businessNeed: d.businessNeed.trim(),
      budget, neededBy: d.neededBy, participantNeeds: d.participantNeeds.trim(), stepFreeRequired: d.stepFreeRequired,
      toolOverlap: d.toolOverlap.trim(), options,
    },
  };
}
