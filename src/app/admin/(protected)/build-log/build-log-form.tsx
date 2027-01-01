"use client";

import { useState, useTransition } from "react";
import { saveBuildLogEntry, deleteBuildLogEntry } from "./actions";
import { formatStats, type Stat } from "@/lib/parse-stats";
import { PublishAtInput } from "@/components/publish-at-input";

type CaseStudy = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  problem: string | null;
  approach: string | null;
  outcome: string | null;
  stack: string | null;
  stats: Stat[] | null;
  project_url: string | null;
  published: boolean;
  publish_at: string | null;
  preview_token: string;
};

export function BuildLogForm({ caseStudy }: { caseStudy?: CaseStudy }) {
  const [pending, startTransition] = useTransition();
  const [saveError, setSaveError] = useState("");

  // onSubmit rather than action: React resets an action's form when it
  // returns, which would wipe the text just as we report it wasn't saved.
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setSaveError("");
    startTransition(async () => {
      const result = await saveBuildLogEntry(formData);
      if (result?.error) setSaveError(result.error);
    });
  }

  function handleDelete() {
    const formData = new FormData();
    formData.set("id", caseStudy!.id);
    startTransition(() => deleteBuildLogEntry(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {caseStudy && <input type="hidden" name="id" value={caseStudy.id} />}
      <label className="flex flex-col gap-1.5 text-sm">
        Title
        <input
          name="title"
          required
          defaultValue={caseStudy?.title}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Summary (shown on the Build log index)
        <input
          name="summary"
          defaultValue={caseStudy?.summary ?? ""}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Problem
        <textarea
          name="problem"
          rows={4}
          defaultValue={caseStudy?.problem ?? ""}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Approach
        <textarea
          name="approach"
          rows={4}
          defaultValue={caseStudy?.approach ?? ""}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Outcome
        <textarea
          name="outcome"
          rows={4}
          defaultValue={caseStudy?.outcome ?? ""}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Stack (comma-separated)
        <input
          name="stack"
          defaultValue={caseStudy?.stack ?? ""}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Impact stats (one per line, &quot;VALUE | LABEL&quot; — shown as pull-quotes)
        <textarea
          name="stats_input"
          rows={3}
          placeholder={"40% | faster ingestion\n3x | more citations surfaced"}
          defaultValue={formatStats(caseStudy?.stats)}
          className="rounded-sm border border-line bg-surface px-3 py-2 font-data text-sm"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Project link (optional — leave blank if there&apos;s nothing public to link to)
        <input
          name="project_url"
          type="url"
          placeholder="https://…"
          defaultValue={caseStudy?.project_url ?? ""}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="published" defaultChecked={caseStudy?.published} />
        Published
      </label>
      <PublishAtInput defaultIso={caseStudy?.publish_at} />
      {caseStudy && !caseStudy.published && (
        <p className="text-xs text-muted">
          Draft preview link:{" "}
          <span className="font-data text-teal">
            /build-log/{caseStudy.slug}?preview={caseStudy.preview_token}
          </span>
        </p>
      )}
      {saveError && (
        <p role="alert" className="text-sm text-rust">
          {saveError}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-sm bg-teal px-4 py-2 text-sm font-semibold text-ground disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        {caseStudy && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={pending}
            className="rounded-sm border border-rust px-4 py-2 text-sm text-rust disabled:opacity-60"
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
