"use client";

import { ErrorText, useAction, type Action } from "./action-form";

// A dropdown that saves as soon as it changes, for triaging list rows.
export default function StatusSelect({
  id,
  status,
  options,
  action,
}: {
  id: string;
  status: string;
  options: readonly string[];
  action: Action;
}) {
  const { error, pending, run } = useAction();

  return (
    <div className="max-w-xs text-right">
      <select
        value={status}
        disabled={pending}
        onChange={(e) => run(action, { id, status: e.target.value })}
        className="rounded-sm border border-line bg-surface px-1.5 py-0.5 font-data text-[10px] uppercase tracking-[0.06em] text-muted disabled:opacity-60"
      >
        {options.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
