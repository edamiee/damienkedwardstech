import { createClient } from "@/lib/supabase/server";
import { RowCheckbox, RowForm, rowInput } from "../row-form";
import { saveResearchSource, deleteResearchSource } from "./actions";
import { SOURCE_TYPES, VENDORS, VENDOR_LABELS } from "@/lib/research-findings";
import { formatRelativeTime } from "@/lib/format-relative-time";

type Source = {
  id: string;
  vendor: string;
  name: string;
  source_type: string;
  url: string;
  poll_cadence_minutes: number;
  enabled: boolean;
  trust_score: number;
  consecutive_failures: number;
  last_polled_at: string | null;
};

// The dropdowns are keyed by their saved value because React doesn't move a
// <select> to a new defaultValue. Without it they flip back to the old choice
// after a save, and the next save writes that back.
function SourceForm({ source }: { source?: Source }) {
  const input = rowInput(source?.id);
  return (
    <RowForm
      inline
      id={source?.id}
      save={saveResearchSource}
      remove={deleteResearchSource}
      addLabel="Add source"
    >
      <select
        key={source?.vendor}
        name="vendor"
        defaultValue={source?.vendor ?? VENDORS[0]}
        className={input}
      >
        {VENDORS.map((v) => (
          <option key={v} value={v}>
            {VENDOR_LABELS[v]}
          </option>
        ))}
      </select>
      <input
        name="name"
        placeholder="Name (e.g. dbt-labs/dbt-core releases)"
        required={!source}
        defaultValue={source?.name}
        className={`${source ? "w-40" : "w-56"} ${input}`}
      />
      <select
        key={source?.source_type}
        name="source_type"
        defaultValue={source?.source_type ?? "rss"}
        className={input}
      >
        {SOURCE_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <input
        name="url"
        placeholder="https://…"
        required={!source}
        defaultValue={source?.url}
        className={`min-w-[220px] flex-1 ${input}`}
      />
      <input
        name="poll_cadence_minutes"
        type="number"
        title="Poll cadence, minutes"
        defaultValue={source?.poll_cadence_minutes ?? 360}
        className={`w-20 ${input}`}
      />
      <RowCheckbox name="enabled" label="Enabled" checked={source?.enabled} />
      {source && (
        <span className="order-last w-full font-data text-[10.5px] text-muted">
          trust {Math.round(source.trust_score * 100)}%
          {source.consecutive_failures > 0 && ` · ${source.consecutive_failures} consecutive failures`}
          {source.last_polled_at
            ? ` · last polled ${formatRelativeTime(source.last_polled_at)}`
            : " · never polled"}
        </span>
      )}
    </RowForm>
  );
}

export default async function AdminResearchSourcesPage() {
  const supabase = await createClient();
  const { data: sources } = await supabase
    .from("research_sources")
    .select(
      "id, vendor, name, source_type, url, poll_cadence_minutes, enabled, trust_score, consecutive_failures, last_polled_at"
    )
    .order("vendor", { ascending: true });

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-2xl">Research source registry</h1>
      <p className="mt-1 text-sm text-muted">
        Config-driven — adding a row here is enough for the pipeline-research-agent
        pipeline to start polling it on its next run, no deploy needed. See{" "}
        <span className="font-data text-[12px]">docs/research-assistant/design.md §1</span>.
        Fill in real feed/changelog URLs; nothing here polls until the
        ingestion pipeline is deployed.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {(sources as Source[] | null ?? []).map((s) => (
          <SourceForm key={s.id} source={s} />
        ))}
        {(!sources || sources.length === 0) && (
          <p className="text-sm text-muted">No sources registered yet — add one below.</p>
        )}
      </div>

      <SourceForm />
    </div>
  );
}
