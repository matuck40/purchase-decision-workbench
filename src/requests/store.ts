import { useSyncExternalStore } from "react";
import { localDate } from "./dates";
import type { PurchaseRequest } from "./model";
import { seedRequests } from "./seed";
import { parseSaved, serialize } from "./storage";

const KEY = "purchase-decision-workbench";

export type StoreState = { requests: PurchaseRequest[]; saved: boolean; recovered: boolean };

let state: StoreState | null = null;
const listeners = new Set<() => void>();

/** Browser storage can be full or disabled; the app then keeps working and says so. */
function write(key: string, text: string): boolean {
  try {
    localStorage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

function load(): StoreState {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // Treated as empty; write() below reports the problem.
  }
  const requests = text === null ? null : parseSaved(text);
  if (requests) return { requests, saved: true, recovered: false };
  // Keep a copy of unreadable data before replacing it with the demo records.
  if (text !== null) write(`${KEY}.unreadable`, text);
  const seeds = seedRequests(localDate(new Date()));
  return { requests: seeds, saved: write(KEY, serialize(seeds)), recovered: text !== null };
}

function commit(requests: PurchaseRequest[]): boolean {
  const saved = write(KEY, serialize(requests));
  state = { requests, saved, recovered: false };
  listeners.forEach((l) => l());
  return saved;
}

function subscribe(listener: () => void) {
  // Another tab changed the data: forget ours and read it again.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    state = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** null while the page is prerendered, because the server cannot see browser storage. */
export const useStore = () => useSyncExternalStore(subscribe, () => (state ??= load()), () => null);

/** Add or replace one request. Returns whether it reached browser storage. */
export function saveRequest(request: PurchaseRequest): boolean {
  const all = (state ??= load()).requests;
  const exists = all.some((r) => r.id === request.id);
  return commit(exists ? all.map((r) => (r.id === request.id ? request : r)) : [request, ...all]);
}

export const resetDemo = () => commit(seedRequests(localDate(new Date())));
