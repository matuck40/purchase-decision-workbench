import { useState } from "react";
import type { PurchaseRequest, Status } from "@/requests/model";
import { formatUsd } from "@/requests/policy";
import { Button, INPUT, STATUS_LABEL, StatusBadge } from "./ui";

export function RequestList({ requests, currentId, onOpen }: { requests: PurchaseRequest[]; currentId: string; onOpen: () => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | "all">("all");
  const words = query.trim().toLowerCase();
  const shown = requests.filter((r) =>
    (status === "all" || r.status === status) &&
    [r.title, r.requester, ...r.options.map((o) => o.supplier)].join(" ").toLowerCase().includes(words));

  return (
    <nav id="request-list" tabIndex={-1} aria-label="Purchase requests" className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">Search
          <input id="search" type="search" className={INPUT} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label className="text-sm font-medium">Status
          <select className={INPUT} value={status} onChange={(e) => setStatus(e.target.value as Status | "all")}>
            <option value="all">All</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <p role="status" className="text-sm text-slate-600">{shown.length} of {requests.length} requests</p>
      {shown.length === 0 ? (
        <div className="space-y-3">
          <p>{requests.length ? "No requests match this search and status." : "There are no requests yet."}</p>
          {requests.length > 0 && <Button onClick={() => { setQuery(""); setStatus("all"); document.getElementById("search")?.focus(); }}>Clear filters</Button>}
        </div>
      ) : (
        <ul className="divide-y divide-slate-300 border-y border-slate-300">
          {shown.map((r) => (
            <li key={r.id}>
              <a href={`#${r.id}`} onClick={onOpen} aria-current={r.id === currentId ? "page" : undefined} className="block px-3 py-3 hover:bg-white aria-[current]:bg-white aria-[current]:shadow-[inset_4px_0_0_var(--color-teal-800)]">
                <span className="block font-medium wrap-anywhere">{r.title}</span>
                <span className="mt-1 flex items-center justify-between gap-2 text-sm text-slate-600">
                  {r.budget === null ? "Budget not known" : `Budget ${formatUsd(r.budget)}`} <StatusBadge status={r.status} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
