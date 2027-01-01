import type { ComponentProps, ReactNode } from "react";

// Shared building blocks for the long admin forms (site content, posts,
// build log) — one label + input/textarea, so each form lists its fields
// instead of repeating the markup.
const INPUT = "rounded-sm border border-line bg-surface px-3 py-2";

export function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-teal">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

// `mono` is the extra font class for fields holding structured text.
type Extra = { label: ReactNode; mono?: string };

export function Field({ label, mono, ...props }: Extra & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <input className={mono ? `${INPUT} ${mono}` : INPUT} {...props} />
    </label>
  );
}

export function Area({ label, mono, ...props }: Extra & ComponentProps<"textarea">) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <textarea className={mono ? `${INPUT} ${mono}` : INPUT} {...props} />
    </label>
  );
}
