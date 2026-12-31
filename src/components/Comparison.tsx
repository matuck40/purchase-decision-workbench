import type { ReactNode } from "react";
import { compareOptions } from "@/requests/compare";
import { addDays } from "@/requests/dates";
import type { Answer, Option, PurchaseRequest } from "@/requests/model";
import { assess, formatUsd, HORIZON_MONTHS } from "@/requests/policy";
import { formatDate } from "./ui";

const ANSWER: Record<Answer, string> = { yes: "Yes", no: "No", unknown: "Not stated" };
const PERIOD = { "one-time": "one-time", monthly: "per month", annual: "per year" };

export function Comparison({ request: r, today, chosenId, onChoose }: {
  request: PurchaseRequest; today: string; chosenId: string | null; onChoose: ((id: string) => void) | null;
}) {
  const recurring = r.options.some((o) => o.billing !== "one-time");
  const rows: [string, (o: Option) => ReactNode][] = [
    ["Price", (o) => o.price === null ? "Not known yet" : `${formatUsd(o.price)} ${PERIOD[o.billing]}`],
    [recurring ? `Total over ${HORIZON_MONTHS} months` : "Total cost", (o) => <strong>{formatUsd(assess(r, o, today).cost)}</strong>],
  ];
  if (r.category === "equipment") {
    rows.push(["Delivery if ordered today", (o) =>
      o.deliveryDays === null ? "Not stated" : `${o.deliveryDays} days (${formatDate(addDays(today, o.deliveryDays))})`]);
  }
  if (r.category === "event") rows.push(["Step-free", (o) => ANSWER[o.stepFree]]);
  rows.push(["Can be cancelled", (o) => ANSWER[o.cancellable]], ["Terms", (o) => o.terms || "Not stated"]);
  rows.push(["Against requirements", (o) => {
    const { unmet, cautions, gaps } = assess(r, o, today);
    return (
      <ul className="space-y-1">
        {unmet.map((u) => <li key={u} className="font-medium text-red-800">✕ {u}</li>)}
        {cautions.map((c) => <li key={c} className="text-amber-900">! {c}</li>)}
        {!unmet.length && (gaps.length
          ? <li className="text-amber-900">? Cannot be confirmed yet</li>
          : <li className="font-medium text-emerald-800">✓ Meets stated requirements</li>)}
      </ul>
    );
  }]);

  return (
    <section aria-labelledby="compare-heading">
      <h3 id="compare-heading" className="text-xl font-semibold">Compare options</h3>
      <div className="mt-3 overflow-x-auto rounded-md border border-slate-300 bg-white" tabIndex={0} role="group" aria-labelledby="compare-heading">
        <table className={`w-full border-collapse text-left align-top text-sm sm:text-base ${r.options.length > 2 ? "min-w-xl" : "table-fixed"}`}>
          <thead>
            <tr>
              <th scope="col" className="w-[32%] p-2 sm:w-1/4 sm:p-3 text-sm font-medium text-slate-600">Option</th>
              {r.options.map((o) => (
                <th key={o.id} scope="col" className={`p-2 text-base wrap-anywhere sm:p-3 sm:text-lg ${o.id === chosenId ? "bg-teal-50" : ""}`}>
                  {onChoose ? (
                    <label className="flex min-h-8 cursor-pointer items-center gap-2">
                      <input type="radio" name="option" className="size-5 shrink-0 accent-teal-800" checked={o.id === chosenId} onChange={() => onChoose(o.id)} />
                      {o.supplier}
                    </label>
                  ) : (
                    <>{o.supplier}{o.id === chosenId && <span className="block text-sm font-medium text-teal-900">Selected</span>}</>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label} className="border-t border-slate-200">
                <th scope="row" className="p-2 align-top text-sm sm:p-3 font-medium text-slate-600">{label}</th>
                {r.options.map((o) => (
                  <td key={o.id} className={`p-2 align-top wrap-anywhere sm:p-3 ${o.id === chosenId ? "bg-teal-50" : ""}`}>{cell(o)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 max-w-prose space-y-1">
        {compareOptions(r, today).map((line) => <li key={line}>{line}</li>)}
      </ul>
      {recurring && (
        <p className="mt-2 max-w-prose text-sm text-slate-600">
          Assumption: recurring costs are compared over {HORIZON_MONTHS} months. One-time costs count once.
        </p>
      )}
    </section>
  );
}
