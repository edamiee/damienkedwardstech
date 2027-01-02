"use client";

import { useFormStatus } from "react-dom";

export function RebuildButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-sm bg-teal px-4 py-2 text-sm font-semibold text-ground disabled:opacity-60"
    >
      {pending ? "Rebuilding, this can take a minute…" : "Rebuild index now"}
    </button>
  );
}
