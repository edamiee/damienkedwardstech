"use client";

import { useState, useSyncExternalStore } from "react";
import { toDatetimeLocalValue } from "@/lib/datetime-input";

const subscribe = () => () => {};

// A datetime-local value carries no timezone, and the server runs in UTC — so
// the browser does both conversions and submits a real UTC timestamp. Until
// it's edited, the stored timestamp is passed through unchanged. Disabled until
// this script runs: a date picked before that wouldn't be submitted, and the
// post would go live right away.
export function PublishAtInput({ defaultIso }: { defaultIso?: string | null }) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [edited, setEdited] = useState<string | null>(null);

  const shown = edited ?? (hydrated ? toDatetimeLocalValue(defaultIso) : "");
  const submitted =
    edited === null ? (defaultIso ?? "") : edited ? new Date(edited).toISOString() : "";

  return (
    <label className="flex flex-col gap-1.5 text-sm">
      Publish at (your local time; optional — leave blank to publish immediately once checked above)
      <input
        type="datetime-local"
        disabled={!hydrated}
        value={shown}
        onChange={(e) => setEdited(e.target.value)}
        className="rounded-sm border border-line bg-surface px-3 py-2"
      />
      <input type="hidden" name="publish_at" value={submitted} />
    </label>
  );
}
