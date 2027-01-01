"use client";

import { useTransition } from "react";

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
  action: (formData: FormData) => Promise<void>;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <select
      value={status}
      disabled={isPending}
      onChange={(e) => {
        const formData = new FormData();
        formData.set("id", id);
        formData.set("status", e.target.value);
        startTransition(() => {
          action(formData);
        });
      }}
      className="rounded-sm border border-line bg-surface px-1.5 py-0.5 font-data text-[10px] uppercase tracking-[0.06em] text-muted disabled:opacity-60"
    >
      {options.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}
