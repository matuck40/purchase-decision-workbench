"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { localDate } from "@/requests/dates";
import type { PurchaseRequest } from "@/requests/model";
import { formatUsd, HORIZON_MONTHS, MANAGER_LIMIT } from "@/requests/policy";
import { resetDemo, saveRequest, useStore } from "@/requests/store";
import { applyEdit } from "@/requests/workflow";
import { RequestDetail } from "./RequestDetail";
import { RequestForm } from "./RequestForm";
import { RequestList } from "./RequestList";
import { Button, STATUS_LABEL } from "./ui";

// The open request lives in the URL (#equipment), so reload and Back work.
const subscribeHash = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
const useHash = () => useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");

export function Workbench() {
  const store = useStore();
  const hash = useHash();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ about: string; text: string } | null>(null);
  const messageBox = useRef<HTMLDivElement>(null);

  const creating = hash === "new";
  const request = store?.requests.find((r) => r.id === hash);
  const editing = request !== undefined && editingId === request.id;

  // Opening a request or form moves focus to its heading, as a page change would.
  const view = creating ? "new" : request ? `${request.id}:${editing}` : "";
  const previousView = useRef("");
  useEffect(() => {
    if (view !== previousView.current && document.activeElement !== messageBox.current) {
      document.getElementById(view ? "detail-heading" : "request-list")?.focus();
    }
    previousView.current = view;
  }, [view]);

  if (!store) return <p className="p-8">Loading requests…</p>;

  function save(next: PurchaseRequest, text: string) {
    const saved = saveRequest(next);
    setMessage({ about: next.id, text: `${text} ${saved ? "Saved in this browser." : "It could not be saved and will be lost on reload."}` });
    messageBox.current?.focus();
  }

  function saveForm(edited: PurchaseRequest) {
    setEditingId(null);
    if (!request) {
      save(edited, "Request created.");
      window.location.replace(`#${edited.id}`); // Back should not return to an empty form
      return;
    }
    const next = applyEdit(request, edited, new Date());
    save(next, next === request ? "No changes to save."
      : next.status !== request.status ? `Changes returned this request to: ${STATUS_LABEL[next.status]}.` : "Changes recorded.");
  }

  function reset() {
    if (!window.confirm("Replace all requests and decisions with the original demo data?")) return;
    resetDemo();
    setEditingId(null);
    setMessage(null);
    window.location.hash = "";
  }

  const open = creating || request;
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 py-4">
        <div>
          <h1 className="text-xl font-semibold">Purchase decision workbench</h1>
          <p className="text-sm text-slate-600">Demo with fictional data, saved only in this browser</p>
        </div>
        <div className="flex gap-3">
          <Button onClick={reset}>Reset demo</Button>
          <a href="#new" className="flex min-h-11 items-center rounded-md bg-teal-800 px-4 py-2 font-medium text-white hover:bg-teal-900">New request</a>
        </div>
      </header>

      {!store.saved && <p role="alert" className="mt-4 rounded-md bg-red-50 p-4 text-red-900">This browser is not saving data. Changes will be lost on reload.</p>}
      {store.recovered && <p role="alert" className="mt-4 rounded-md bg-amber-50 p-4 text-amber-950">The saved data could not be read, so the demo data was loaded. A copy of the old data was kept in browser storage.</p>}

      <div className="mt-6 gap-10 lg:grid lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className={open ? "hidden lg:block" : ""}><RequestList requests={store.requests} currentId={hash} onOpen={() => setEditingId(null)} /></div>
        <main className={open ? "" : "mt-8 lg:mt-0"}>
          {open && <a href="#" className="mb-4 inline-block py-2 font-medium text-teal-900 underline lg:hidden">All requests</a>}
          <div ref={messageBox} tabIndex={-1} role="status">
            {message && message.about === request?.id && (
              <p className="mb-5 rounded-md border border-emerald-700 bg-emerald-50 px-4 py-3 font-medium text-emerald-950">{message.text}</p>
            )}
          </div>
          {creating || editing ? (
            <RequestForm key={hash} request={request ?? null} onSave={saveForm}
              onCancel={() => { setEditingId(null); if (creating) window.location.hash = ""; }} />
          ) : request ? (
            <RequestDetail key={`${request.id}-${request.history.length}`} request={request} today={localDate(new Date())}
              onEdit={() => { setMessage(null); setEditingId(request.id); }}
              onChange={(next) => save(next, `Status: ${STATUS_LABEL[next.status]}.`)} />
          ) : (
            <Welcome missing={hash !== ""} />
          )}
        </main>
      </div>
    </div>
  );
}

const Welcome = ({ missing }: { missing: boolean }) => (
  <section className="max-w-prose space-y-4">
    {missing && <p role="alert" className="rounded-md bg-amber-50 p-4 text-amber-950">That request does not exist in this browser.</p>}
    <h2 className="text-2xl font-semibold">Choose a request to review</h2>
    <p>Compare its options, then approve it, decline it or ask a question. Every decision keeps its reason.</p>
    <h3 className="text-lg font-semibold">Who decides</h3>
    <ul className="list-disc space-y-2 pl-5">
      <li><strong>Nobody yet</strong>, if key information is missing. Ask for it first.</li>
      <li><strong>Finance</strong>, if the cost recurs, the total is above {formatUsd(MANAGER_LIMIT)}, or the option misses a stated requirement such as the date, budget or access.</li>
      <li><strong>You</strong>, for everything else.</li>
    </ul>
    <p className="text-sm text-slate-600">Recurring costs count over {HORIZON_MONTHS} months. Finance is simulated here.</p>
  </section>
);
