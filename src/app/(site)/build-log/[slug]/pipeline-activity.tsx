import {
  buildCommitCalendarWeeks,
  formatRate,
  formatHours,
  type CommitCalendarDay,
  type PipelineActivityMetrics,
} from "@/lib/pipeline-metrics";
import { formatRelativeTime } from "@/lib/format-relative-time";

const LEVEL_CLASSES = ["bg-line", "bg-teal/25", "bg-teal/50", "bg-teal/75", "bg-teal"];

const monthOf = (week: CommitCalendarDay[]) =>
  new Date(week[0].date).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

// Live numbers and a commit heatmap for the one build log entry that describes
// the GitHub activity pipeline.
export function PipelineActivity({
  metrics,
  days,
}: {
  metrics: PipelineActivityMetrics | null;
  days: CommitCalendarDay[];
}) {
  const weeks = buildCommitCalendarWeeks(days);
  const busiest = Math.max(1, ...days.map((d) => d.count));
  const stats = metrics && [
    { label: "Commits", value: metrics.totalCommits.toLocaleString() },
    { label: "Active repos", value: metrics.activeRepos.toLocaleString() },
    { label: "Pull requests", value: metrics.totalPrs.toLocaleString() },
    { label: "PR merge rate", value: formatRate(metrics.mergedPrs, metrics.totalPrs) },
    { label: "Issues", value: metrics.totalIssues.toLocaleString() },
    { label: "Issue close rate", value: formatRate(metrics.closedIssues, metrics.totalIssues) },
    metrics.avgPrCycleTimeHours !== null && {
      label: "Avg PR cycle time",
      value: formatHours(metrics.avgPrCycleTimeHours),
    },
    metrics.avgIssueCloseHours !== null && {
      label: "Avg time to close",
      value: formatHours(metrics.avgIssueCloseHours),
    },
  ];

  return (
    <>
      {stats && (
        <div className="mt-8 rounded-sm border border-teal bg-surface p-5">
          <p className="font-data text-[11.5px] font-semibold uppercase tracking-[0.06em] text-teal">
            Live from the pipeline
          </p>
          <p className="mt-1.5 max-w-[58ch] text-[13px] text-muted">
            Queried from the same Postgres marts this entry describes, on every page load — not a
            snapshot pasted in once.
            {metrics?.lastIngestedAt && ` Last ingested ${formatRelativeTime(metrics.lastIngestedAt)}.`}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {stats.map(
              (stat) =>
                stat && (
                  <div key={stat.label}>
                    <p className="font-display text-2xl text-teal">{stat.value}</p>
                    <p className="mt-0.5 text-[11.5px] text-muted">{stat.label}</p>
                  </div>
                )
            )}
          </div>
        </div>
      )}

      <div className="mt-6 rounded-sm border border-line bg-surface p-5">
        <p className="font-data text-[11.5px] font-semibold uppercase tracking-[0.06em] text-teal">
          Commit activity, last 12 months
        </p>
        <p className="mt-1.5 max-w-[58ch] text-[13px] text-muted">
          Queried from marts.fct_commits, grouped by day — the same table
          the stats above come from.
        </p>
        <div className="mt-4 overflow-x-auto">
          <div className="inline-flex gap-[3px] pb-1">
            {weeks.map((week, i) => (
              <div key={week[0].date} className="flex flex-col gap-[3px]">
                <div className="h-[13px] font-data text-[9.5px] text-muted">
                  {i === 0 || monthOf(week) !== monthOf(weeks[i - 1]) ? monthOf(week) : ""}
                </div>
                {week.map(({ date, count }) => (
                  <div
                    key={date}
                    title={`${count} commit${count === 1 ? "" : "s"} on ${date}`}
                    className={`h-[11px] w-[11px] rounded-[2px] ${LEVEL_CLASSES[Math.ceil((count / busiest) * 4)]}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
          <span>Less</span>
          {LEVEL_CLASSES.map((cls) => (
            <span key={cls} className={`h-[11px] w-[11px] rounded-[2px] ${cls}`} />
          ))}
          <span>More</span>
        </div>
      </div>
    </>
  );
}
