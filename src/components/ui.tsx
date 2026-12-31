import type { ComponentProps, ReactNode } from "react";
import type { Status } from "@/requests/model";

export const STATUS_LABEL: Record<Status, string> = {
  open: "Needs decision",
  clarification: "Awaiting clarification",
  finance: "With Finance",
  approved: "Approved",
  declined: "Declined",
};

const STATUS_STYLE: Record<Status, string> = {
  open: "bg-sky-100 text-sky-950",
  clarification: "bg-amber-100 text-amber-950",
  finance: "bg-violet-100 text-violet-950",
  approved: "bg-emerald-100 text-emerald-950",
  declined: "bg-slate-200 text-slate-900",
};

export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${STATUS_STYLE[status]}`}>
    {STATUS_LABEL[status]}
  </span>
);

const BUTTON = {
  primary: "bg-teal-800 text-white hover:bg-teal-900 border-teal-800",
  secondary: "bg-white text-slate-900 hover:bg-slate-100 border-slate-400",
};

export const Button = ({ look = "secondary", className = "", ...props }: ComponentProps<"button"> & { look?: keyof typeof BUTTON }) => (
  <button type="button" className={`min-h-11 cursor-pointer rounded-md border px-4 py-2 font-medium ${BUTTON[look]} ${className}`} {...props} />
);

export const INPUT = "mt-1 block w-full rounded-md border border-slate-500 bg-white px-3 py-2 aria-invalid:border-red-700 aria-invalid:border-2";

/** Label, optional hint and error, tied to the control for screen readers. */
export function Field({ id, label, hint, error, children }: {
  id: string; label: string; hint?: string; error?: string;
  children: (props: { id: string; className: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className="font-medium">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-sm text-slate-600">{hint}</p>}
      {children({ id, className: INPUT, "aria-invalid": Boolean(error), "aria-describedby": describedBy || undefined })}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-800">{error}</p>}
    </div>
  );
}

export const ErrorList = ({ errors }: { errors: string[] }) => (
  <div role="alert" id="decision-errors" tabIndex={-1}>
    {errors.length > 0 && (
      <ul className="rounded-md border border-red-700 bg-red-50 px-4 py-3 text-red-900">
        {errors.map((e) => <li key={e}>{e}</li>)}
      </ul>
    )}
  </div>
);

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
