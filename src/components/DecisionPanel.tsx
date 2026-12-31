import { useState } from "react";
import { flushSync } from "react-dom";
import type { PurchaseRequest } from "@/requests/model";
import { assess, requestGaps } from "@/requests/policy";
import { decide, reopen, type Decision, type Result } from "@/requests/workflow";
import { Button, ErrorList, Field } from "./ui";

type Props = {
  request: PurchaseRequest; today: string; chosenId: string | null;
  onChange: (r: PurchaseRequest) => void; onEdit: () => void;
};

export function DecisionPanel({ request: r, today, chosenId, onChange, onEdit }: Props) {
  const [reason, setReason] = useState("");
  const [coverPlan, setCoverPlan] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  // Errors describe one attempt: choosing another option makes them out of date.
  const [errorsFor, setErrorsFor] = useState(chosenId);
  if (errorsFor !== chosenId) {
    setErrorsFor(chosenId);
    setErrors([]);
  }

  function finish(result: Result) {
    if (result.ok) return onChange(result.request);
    flushSync(() => setErrors(result.errors));
    document.getElementById("decision-errors")?.focus();
  }
  const submit = (actor: Decision["actor"], kind: Decision["kind"]) =>
    finish(decide(r, { actor, kind, optionId: chosenId, reason, coverPlan }, new Date()));

  const option = r.options.find((o) => o.id === chosenId);
  const result = option && assess(r, option, today);
  const reasonField = (label: string, hint?: string) => (
    <Field id="reason" label={label} hint={hint}>
      {(p) => <textarea {...p} rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setErrors([]); }} />}
    </Field>
  );

  if (r.status === "open") {
    const gaps = result?.gaps ?? requestGaps(r);
    const blocked = gaps.length > 0;
    return (
      <Panel title="Your decision">
        {blocked ? (
          <div className="rounded-md bg-amber-50 p-4 text-amber-950">
            <p className="font-medium">Approval is blocked until these are answered:</p>
            <ul className="mt-1 list-disc pl-5">{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            <Button className="mt-3" onClick={() => setReason(gaps.join(" "))}>Use these as my question</Button>
          </div>
        ) : !result ? (
          <p>Select an option in the table to see who can approve it.</p>
        ) : result.route === "manager" ? (
          <p><strong>You can approve {option.supplier} yourself.</strong> It is a one-time cost within your limit and meets every stated requirement.</p>
        ) : (
          <div>
            <p><strong>Finance decides on {option?.supplier}.</strong> Why:</p>
            <ul className="mt-1 list-disc pl-5">{result.financeReasons.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        )}
        {result && result.unmet.length > 0 && !blocked && (
          <Field id="cover" label="How will the team manage the missed requirement?" hint={`${option?.supplier}: ${result.unmet.join(", ")}. Required for approval.`}>
            {(p) => <textarea {...p} rows={2} value={coverPlan} onChange={(e) => { setCoverPlan(e.target.value); setErrors([]); }} />}
          </Field>
        )}
        {reasonField("Reason or question", "Recorded with your decision. Say why this option, or what you still need to know.")}
        <ErrorList errors={errors} />
        <div className="flex flex-wrap gap-3">
          {!blocked && (
            <Button look="primary" onClick={() => submit("manager", "approve")}>
              {result?.route === "finance" ? "Send to Finance" : "Approve"}
            </Button>
          )}
          <Button look={blocked ? "primary" : "secondary"} onClick={() => submit("manager", "clarify")}>Ask for clarification</Button>
          <Button onClick={() => submit("manager", "decline")}>Decline</Button>
        </div>
      </Panel>
    );
  }

  if (r.status === "finance") {
    return (
      <Panel title="Finance review (simulated)">
        <p>In this demo you also play Finance. The manager selected <strong>{option?.supplier}</strong>.</p>
        <dl className="space-y-2">
          <div><dt className="text-sm text-slate-600">Manager&apos;s reason</dt><dd className="whitespace-pre-wrap">{r.selection?.reason}</dd></div>
          {r.selection?.coverPlan && (
            <div><dt className="text-sm text-slate-600">Plan for the missed requirement</dt><dd className="whitespace-pre-wrap">{r.selection.coverPlan}</dd></div>
          )}
          <div><dt className="text-sm text-slate-600">Why Finance is involved</dt><dd>{result?.financeReasons.join(". ")}.</dd></div>
        </dl>
        {reasonField("Finance reason or question")}
        <ErrorList errors={errors} />
        <div className="flex flex-wrap gap-3">
          <Button look="primary" onClick={() => submit("finance", "approve")}>Approve as Finance</Button>
          <Button onClick={() => submit("finance", "clarify")}>Ask for clarification</Button>
          <Button onClick={() => submit("finance", "decline")}>Decline as Finance</Button>
        </div>
      </Panel>
    );
  }

  const waiting = r.status === "clarification";
  const gaps = requestGaps(r);
  return (
    <Panel title={waiting ? "Waiting for an answer" : "Decision recorded"}>
      {waiting && (
        <p><strong>This request is not approved.</strong> Question asked: {r.history.find((e) => e.action === "Asked for clarification")?.reason}</p>
      )}
      {waiting && gaps.length > 0 ? (
        <>
          <p>When the requester replies, add the answer to the request. It returns to you for a decision once nothing is missing.</p>
          <Button look="primary" onClick={onEdit}>Add the missing information</Button>
        </>
      ) : (
        <>
          {reasonField(waiting ? "What was the answer?" : "Why reopen this decision?", waiting ? undefined : "The recorded decision stays in the history.")}
          <ErrorList errors={errors} />
          <Button onClick={() => finish(reopen(r, reason, new Date()))}>{waiting ? "Record answer and resume" : "Reopen decision"}</Button>
        </>
      )}
    </Panel>
  );
}

const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section aria-labelledby="decision-heading" className="space-y-4 rounded-md border border-slate-300 bg-white p-5">
    <h3 id="decision-heading" className="text-xl font-semibold">{title}</h3>
    {children}
  </section>
);
