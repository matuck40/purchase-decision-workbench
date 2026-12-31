import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { emptyDraft, emptyOption, parseDraft, toDraft, type Draft, type FormErrors, type OptionDraft } from "@/requests/form";
import type { PurchaseRequest } from "@/requests/model";
import { Button, Field } from "./ui";

const ANSWERS = [["unknown", "Not known"], ["yes", "Yes"], ["no", "No"]];
const optionsOf = (pairs: string[][]) => pairs.map(([value, label]) => <option key={value} value={value}>{label}</option>);

export function RequestForm({ request, onSave, onCancel }: {
  request: PurchaseRequest | null; onSave: (r: PurchaseRequest) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => (request ? toDraft(request) : emptyDraft()));
  const [errors, setErrors] = useState<FormErrors>({});
  const form = useRef<HTMLFormElement>(null);

  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const setOption = (id: string, change: Partial<OptionDraft>) =>
    setDraft((d) => ({ ...d, options: d.options.map((o) => (o.id === id ? { ...o, ...change } : o)) }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseDraft(draft, request, crypto.randomUUID());
    if (parsed.ok) return onSave(parsed.request);
    flushSync(() => setErrors(parsed.errors));
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus();
  }

  const text = (key: "title" | "requester" | "budget", label: string, hint?: string) => (
    <Field id={key} label={label} hint={hint ?? (key === "budget" ? "Leave blank if not known." : undefined)} error={errors[key]}>
      {(p) => <input {...p} value={draft[key]} inputMode={key === "budget" ? "decimal" : undefined} onChange={(e) => set({ [key]: e.target.value })} />}
    </Field>
  );
  const area = (key: "businessNeed" | "participantNeeds" | "toolOverlap", label: string, hint: string) => (
    <Field id={key} label={label} hint={hint}>
      {(p) => <textarea {...p} rows={2} value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} />}
    </Field>
  );

  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-6">
      <h2 id="detail-heading" tabIndex={-1} className="text-2xl font-semibold">{request ? `Edit: ${request.title}` : "New request"}</h2>
      {request && request.status !== "open" && request.status !== "clarification" && (
        <p className="rounded-md bg-sky-50 p-4 text-sky-950">
          Changing a requirement{request.selection ? ", or the selected option," : " or an option"} returns this request for a new decision. The history is kept.
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {text("title", "Title")}
        {text("requester", "Requested by")}
        <Field id="category" label="Type">
          {(p) => (
            <select {...p} value={draft.category} onChange={(e) => set({ category: e.target.value as Draft["category"] })}>
              {optionsOf([["equipment", "Equipment or supplies"], ["event", "Event or venue"], ["subscription", "Subscription"]])}
            </select>
          )}
        </Field>
        {text("budget", draft.category === "subscription" ? "Budget for 12 months (USD)" : "Budget (USD)")}
        <Field id="neededBy" label={draft.category === "event" ? "Event date" : "Needed by"} hint="Leave blank if not known." error={errors.neededBy}>
          {(p) => <input {...p} type="date" value={draft.neededBy} onChange={(e) => set({ neededBy: e.target.value })} />}
        </Field>
      </div>
      {area("businessNeed", "Business need", "What will this let the team do? Leave blank if not known; do not guess.")}
      {draft.category === "event" && (
        <>
          {area("participantNeeds", "Participant needs", "Who is attending, and what do they need at the venue?")}
          <Field id="stepFreeRequired" label="Is step-free access needed?">
            {(p) => <select {...p} value={draft.stepFreeRequired} onChange={(e) => set({ stepFreeRequired: e.target.value as Draft["stepFreeRequired"] })}>{optionsOf(ANSWERS)}</select>}
          </Field>
        </>
      )}
      {draft.category === "subscription" &&
        area("toolOverlap", "Overlap with current tools", "Which tools were checked, and what did you find? Leave blank if not checked.")}

      {draft.options.map((o, i) => {
        const id = (name: string) => `${o.id}.${name}`;
        return (
          <fieldset key={o.id} className="rounded-md border border-slate-300 bg-white p-5">
            <legend className="px-2 font-semibold">Option {i + 1}{o.supplier && `: ${o.supplier}`}</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id={id("supplier")} label="Supplier" error={errors[id("supplier")]}>
                {(p) => <input {...p} value={o.supplier} onChange={(e) => setOption(o.id, { supplier: e.target.value })} />}
              </Field>
              <Field id={id("price")} label="Price (USD, delivery included)" hint="Leave blank if not known." error={errors[id("price")]}>
                {(p) => <input {...p} inputMode="decimal" value={o.price} onChange={(e) => setOption(o.id, { price: e.target.value })} />}
              </Field>
              <Field id={id("billing")} label="Billed">
                {(p) => (
                  <select {...p} value={o.billing} onChange={(e) => setOption(o.id, { billing: e.target.value as OptionDraft["billing"] })}>
                    {optionsOf([["one-time", "Once"], ["monthly", "Every month"], ["annual", "Every year"]])}
                  </select>
                )}
              </Field>
              {draft.category === "equipment" && (
                <Field id={id("deliveryDays")} label="Days to deliver" hint="Leave blank if not known." error={errors[id("deliveryDays")]}>
                  {(p) => <input {...p} inputMode="numeric" value={o.deliveryDays} onChange={(e) => setOption(o.id, { deliveryDays: e.target.value })} />}
                </Field>
              )}
              {draft.category === "event" && (
                <Field id={id("stepFree")} label="Is it step-free?">
                  {(p) => <select {...p} value={o.stepFree} onChange={(e) => setOption(o.id, { stepFree: e.target.value as OptionDraft["stepFree"] })}>{optionsOf(ANSWERS)}</select>}
                </Field>
              )}
              <Field id={id("cancellable")} label="Can it be cancelled?">
                {(p) => <select {...p} value={o.cancellable} onChange={(e) => setOption(o.id, { cancellable: e.target.value as OptionDraft["cancellable"] })}>{optionsOf(ANSWERS)}</select>}
              </Field>
              <Field id={id("terms")} label="Other terms">
                {(p) => <input {...p} value={o.terms} onChange={(e) => setOption(o.id, { terms: e.target.value })} />}
              </Field>
            </div>
            <Button className="mt-4" aria-label={`Remove option ${i + 1}`} onClick={() => {
              set({ options: draft.options.filter((x) => x.id !== o.id) });
              document.getElementById("add-option")?.focus();
            }}>Remove</Button>
          </fieldset>
        );
      })}
      {errors.options && !draft.options.length && <p data-invalid tabIndex={-1} className="font-medium text-red-800">{errors.options}</p>}
      <Button id="add-option" onClick={() => set({ options: [...draft.options, emptyOption(crypto.randomUUID())] })}>Add another option</Button>
      <div className="flex flex-wrap gap-3 border-t border-slate-300 pt-5">
        <Button type="submit" look="primary">Save request</Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
