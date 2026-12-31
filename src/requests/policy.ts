import { addDays, daysBetween, isDate } from "./dates";
import type { Option, PurchaseRequest } from "./model";

/** Highest total, in USD, that the manager can approve without Finance. */
export const MANAGER_LIMIT = 999;
/** Assumed duration for every recurring cost, so that options are comparable. */
export const HORIZON_MONTHS = 12;

// Money is compared in whole cents: 0.1 + 0.2 style rounding must not cross a limit.
const cents = (usd: number) => Math.round(usd * 100);

export const isValidCost = (usd: number | null): usd is number => usd !== null && Number.isFinite(usd) && cents(usd) > 0;

export function formatUsd(usd: number | null): string {
  if (usd === null) return "Not known yet";
  const digits = cents(usd) % 100 === 0 ? 0 : 2;
  return usd.toLocaleString("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
}

/** Total over the common horizon, or null when the price is not usable. */
export function totalCost(option: Option): number | null {
  if (!isValidCost(option.price)) return null;
  const payments = option.billing === "monthly" ? HORIZON_MONTHS : 1;
  return (cents(option.price) * payments) / 100;
}

/** First month at which paying monthly costs at least as much as the annual plan. */
export function breakEvenMonths(monthly: number, annual: number): number | null {
  const months = Math.ceil(cents(annual) / cents(monthly));
  return months <= HORIZON_MONTHS ? months : null;
}

/** Facts about the request itself that must be known before anything is approved. */
export function requestGaps(r: PurchaseRequest): string[] {
  const gaps: string[] = [];
  if (!r.businessNeed.trim()) gaps.push("What business need does this meet?");
  if (!isValidCost(r.budget)) gaps.push("What is the budget?");
  if (r.category === "subscription") {
    if (!r.toolOverlap.trim()) gaps.push("Does a tool we already pay for cover this?");
  } else if (!isDate(r.neededBy)) {
    gaps.push("When is it needed?");
  }
  if (r.category === "event") {
    if (!r.participantNeeds.trim()) gaps.push("Who is attending, and what do they need?");
    if (r.stepFreeRequired === "unknown") gaps.push("Does anyone need step-free access?");
  }
  return gaps;
}

export type Assessment = {
  cost: number | null;
  gaps: string[]; // unknown: blocks approval
  unmet: string[]; // known to miss a requirement: allowed, but explained and escalated
  cautions: string[]; // worth knowing: no effect on who decides
  route: "blocked" | "manager" | "finance";
  financeReasons: string[];
};

/** Everything the rule says about choosing this option today. */
export function assess(r: PurchaseRequest, option: Option, today: string): Assessment {
  const gaps = requestGaps(r);
  const unmet: string[] = [];
  const cautions: string[] = [];
  const cost = totalCost(option);

  if (cost === null) gaps.push(`What does ${option.supplier || "this option"} cost?`);
  else if (isValidCost(r.budget) && cents(cost) > cents(r.budget)) {
    unmet.push(`${formatUsd((cents(cost) - cents(r.budget)) / 100)} over budget`);
  }

  if (r.category === "equipment" && isDate(r.neededBy)) {
    if (option.deliveryDays === null) gaps.push(`When can ${option.supplier} deliver?`);
    else {
      const late = daysBetween(r.neededBy, addDays(today, option.deliveryDays));
      if (late > 0) unmet.push(`Arrives ${late} ${late === 1 ? "day" : "days"} late`);
    }
  }
  if (r.category === "event") {
    if (isDate(r.neededBy) && r.neededBy < today) unmet.push("Event date has passed");
    if (r.stepFreeRequired === "yes") {
      if (option.stepFree === "unknown") gaps.push(`Is ${option.supplier} step-free?`);
      if (option.stepFree === "no") unmet.push("Not step-free");
    }
  }
  if (option.cancellable === "no") cautions.push("Cannot be cancelled");

  const financeReasons: string[] = [];
  if (r.category === "subscription" || option.billing !== "one-time") {
    financeReasons.push("Recurring spend always goes to Finance");
  }
  if (cost !== null && cents(cost) > cents(MANAGER_LIMIT)) {
    financeReasons.push(`${formatUsd(cost)} is above the manager limit of ${formatUsd(MANAGER_LIMIT)}`);
  }
  if (unmet.length) financeReasons.push("It misses a stated requirement");

  const route = gaps.length ? "blocked" : financeReasons.length ? "finance" : "manager";
  return { cost, gaps, unmet, cautions, route, financeReasons };
}
