"use client";

import { ErrorText, useAction } from "../action-form";
import { approveFindingAction, discardFindingAction } from "./actions";
import { DISCARD_REASONS, DISCARD_REASON_LABELS } from "@/lib/discard-reasons";

export default function FindingReviewControls({ id }: { id: string }) {
  const { error, pending, run } = useAction();

  return (
    <div className="max-w-xs text-right">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(approveFindingAction, { id })}
          className="rounded-sm bg-teal px-3 py-1.5 font-data text-[11px] font-semibold uppercase tracking-[0.06em] text-ground disabled:opacity-60"
        >
          Approve
        </button>
        <select
          value=""
          disabled={pending}
          onChange={(e) => run(discardFindingAction, { id, reason: e.target.value })}
          className="rounded-sm border border-line bg-surface px-1.5 py-1.5 font-data text-[11px] uppercase tracking-[0.06em] text-muted disabled:opacity-60"
        >
          <option value="">Discard…</option>
          {DISCARD_REASONS.map((r) => (
            <option key={r} value={r}>
              {DISCARD_REASON_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
