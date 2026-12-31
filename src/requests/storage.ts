import type { PurchaseRequest } from "./model";
import { isDate } from "./dates";
import { isValidCost } from "./policy";

const VERSION = 1;

type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields => typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (o: Fields, keys: string[]) => keys.every((k) => typeof o[k] === "string");
const oneOf = (v: unknown, values: string[]) => typeof v === "string" && values.includes(v);
const ANSWERS = ["yes", "no", "unknown"];

const isKnownOrNull = (v: unknown) => v === null || (typeof v === "number" && isValidCost(v));

const isOption = (v: unknown) =>
  isObject(v) && strings(v, ["id", "supplier", "terms"]) &&
  isKnownOrNull(v.price) &&
  oneOf(v.billing, ["one-time", "monthly", "annual"]) &&
  (v.deliveryDays === null || (typeof v.deliveryDays === "number" && Number.isInteger(v.deliveryDays) && v.deliveryDays >= 0)) &&
  oneOf(v.stepFree, ANSWERS) && oneOf(v.cancellable, ANSWERS);

const isSnapshot = (v: unknown) =>
  isObject(v) && strings(v, ["supplier", "neededBy"]) && typeof v.cost === "number" && typeof v.budget === "number" &&
  Array.isArray(v.unmet) && v.unmet.every((u) => typeof u === "string");

const isEvent = (v: unknown) =>
  isObject(v) && strings(v, ["id", "at", "action", "reason"]) && !Number.isNaN(Date.parse(v.at as string)) &&
  oneOf(v.actor, ["manager", "finance"]) &&
  (v.coverPlan === undefined || typeof v.coverPlan === "string") && (v.snapshot === undefined || isSnapshot(v.snapshot));

function isRequest(v: unknown): v is PurchaseRequest {
  if (!isObject(v)) return false;
  const { options, selection, status } = v;
  if (!strings(v, ["id", "title", "requester", "businessNeed", "neededBy", "participantNeeds", "toolOverlap"])) return false;
  if (!Array.isArray(options) || !options.every(isOption)) return false;
  // A decision must point at an option that exists.
  const needsSelection = status === "finance" || status === "approved";
  const selectionOk = needsSelection
    ? isObject(selection) && strings(selection, ["optionId", "reason", "coverPlan"]) && options.some((o) => o.id === selection.optionId)
    : selection === null;
  return (
    selectionOk && isKnownOrNull(v.budget) &&
    (v.neededBy === "" || isDate(v.neededBy as string)) &&
    oneOf(v.category, ["equipment", "event", "subscription"]) && oneOf(v.stepFreeRequired, ANSWERS) &&
    oneOf(status, ["open", "clarification", "finance", "approved", "declined"]) &&
    Array.isArray(v.history) && v.history.every(isEvent)
  );
}

export const serialize = (requests: PurchaseRequest[]) => JSON.stringify({ version: VERSION, requests });

/** Saved text → requests, or null when it cannot be trusted. */
export function parseSaved(text: string): PurchaseRequest[] | null {
  try {
    const data: unknown = JSON.parse(text);
    if (!isObject(data) || data.version !== VERSION || !Array.isArray(data.requests)) return null;
    return data.requests.every(isRequest) ? data.requests : null;
  } catch {
    return null;
  }
}
