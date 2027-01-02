import { notFound } from "next/navigation";
import { getEntry } from "@/lib/get-entry";
import { getRelatedContent } from "@/lib/related-content";
import { splitList } from "@/lib/content-pairs";
import type { Stat } from "@/lib/parse-stats";
import { Chips, RelatedLinks, Sections } from "@/components/entry-parts";
import { getPipelineActivityMetrics, getPipelineCommitCalendar } from "@/lib/pipeline-metrics";
import { PipelineActivity } from "./pipeline-activity";

// The one entry this live-queried section applies to — a distinct build
// log entry gets to reach into a live data source, everything else stays
// plain content. Not worth generalizing into a per-entry config field for
// a single, one-off integration.
const PIPELINE_METRICS_SLUG = "a-dbt-semantic-layer-over-my-own-github-activity";

export const revalidate = 60;

export default async function BuildLogEntryPage({
  params,
  searchParams,
}: PageProps<"/build-log/[slug]">) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const { entry: cs, isPreview } = await getEntry("case_studies", slug, preview);
  if (!cs) notFound();

  const isPipelineEntry = slug === PIPELINE_METRICS_SLUG;
  const [related, metrics, commitDays] = await Promise.all([
    isPreview ? [] : getRelatedContent("build_log", cs.id),
    isPipelineEntry ? getPipelineActivityMetrics() : null,
    isPipelineEntry ? getPipelineCommitCalendar() : null,
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: cs.title,
    description: cs.summary ?? undefined,
    datePublished: cs.published_at ?? undefined,
    url: `https://damienkedwards.tech/build-log/${slug}`,
    author: { "@type": "Person", name: "Damien Edwards" },
  };

  return (
    <article className="mx-auto max-w-4xl px-6 py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {isPreview && (
        <p className="mb-4 inline-block rounded-sm border border-rust bg-surface px-3 py-1.5 text-xs font-semibold text-rust">
          Draft preview — not publicly visible yet
        </p>
      )}
      {cs.published_at && (
        <p className="font-data text-[11.5px] text-muted">
          {new Date(cs.published_at).toLocaleDateString(undefined, { dateStyle: "long" })}
        </p>
      )}
      <h1 className="mt-2 font-display text-3xl">{cs.title}</h1>
      {cs.summary && (
        <p className="mt-3 max-w-[60ch] text-[15.5px] text-muted">{cs.summary}</p>
      )}

      <Chips items={splitList(cs.stack, ",")} className="mt-4" />

      {cs.stats && (cs.stats as Stat[]).length > 0 && (
        <div className="mt-8 flex flex-wrap gap-8">
          {(cs.stats as Stat[]).map((stat) => (
            <div key={stat.label}>
              <p className="font-display text-3xl text-teal">{stat.value}</p>
              <p className="mt-1 text-[12.5px] text-muted">{stat.label}</p>
            </div>
          ))}
        </div>
      )}

      {commitDays && <PipelineActivity metrics={metrics} days={commitDays} />}

      {cs.project_url && (
        <a
          href={cs.project_url}
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex items-center gap-2 rounded-sm bg-teal px-5 py-2.5 text-sm font-semibold text-ground"
        >
          View project ↗
        </a>
      )}

      <Sections
        sections={[
          { label: "Problem", body: cs.problem },
          { label: "Approach", body: cs.approach },
          { label: "Outcome", body: cs.outcome },
        ]}
      />

      <RelatedLinks items={related} />
    </article>
  );
}
