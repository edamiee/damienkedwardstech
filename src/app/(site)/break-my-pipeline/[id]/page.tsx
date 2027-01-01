import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IncidentSteps, OutcomeBanner } from "@/components/incident-steps";
import { getIncident } from "@/lib/pipeline-agent";

// Visitor-written SQL is shown here, so keep these out of search results.
export const metadata: Metadata = {
  title: "Incident replay",
  robots: { index: false },
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export default async function IncidentPage({ params }: PageProps<"/break-my-pipeline/[id]">) {
  const { id } = await params;
  const incident = UUID.test(id) ? await getIncident(id) : null;
  if (!incident) notFound();

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-3xl sm:text-4xl">Incident replay</h1>
      <p className="mt-4 text-[15.5px] text-muted">
        A visitor sabotaged the raw data with this SQL. The agent was only told which tests failed.
      </p>
      <pre className="mt-4 overflow-x-auto rounded-sm border border-line bg-surface p-4 font-data text-[12.5px] leading-relaxed text-rust">
        {incident.sabotage_sql}
      </pre>

      <div className="mt-8">
        <IncidentSteps steps={incident.steps} />
      </div>
      <div className="mt-4">
        <OutcomeBanner
          outcome={incident.outcome}
          seconds={Math.round(incident.duration_ms / 1000)}
          costUsd={Number(incident.cost_usd)}
        >
          <Link href="/break-my-pipeline" className="font-semibold underline">
            Try to stump it
          </Link>
        </OutcomeBanner>
      </div>
    </div>
  );
}
