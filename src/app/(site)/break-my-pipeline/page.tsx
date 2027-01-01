import type { Metadata } from "next";
import { BreakMyPipeline } from "@/components/break-my-pipeline";
import { getScore } from "@/lib/pipeline-agent";

export const metadata: Metadata = {
  title: "Break my pipeline",
  description: "Sabotage a real data pipeline in your browser and watch an AI agent find the cause and fix it.",
};

export default async function BreakMyPipelinePage() {
  const score = await getScore();

  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="max-w-[22ch] text-balance font-display text-3xl sm:text-4xl">Break my pipeline</h1>
      <p className="mt-5 max-w-[62ch] text-[15.5px] text-muted">
        This is a real data pipeline with real tests. Sabotage the raw data any way you like. An AI
        agent gets paged without being told what you did. It has to find the cause, patch the SQL,
        and pass every test.
      </p>
      {score && score.fixed + score.stumped > 0 && (
        <p className="mt-4 text-sm">
          <span className="text-teal">Agent {score.fixed.toLocaleString("en-US")}</span>
          <span className="text-muted">, </span>
          <span className="text-rust">Humans {score.stumped.toLocaleString("en-US")}</span>
        </p>
      )}

      <div className="mt-8">
        <BreakMyPipeline />
      </div>

      <div className="mt-12 max-w-[62ch] border-t border-line pt-8">
        <h2 className="font-display text-lg">How it works</h2>
        <p className="mt-2 text-sm text-muted">
          The warehouse is DuckDB running inside your browser tab, so your SQL never touches a real
          database. Claude chooses each step: query the data, patch a model, or escalate to a human.
          It can&apos;t edit the raw data, the tests, or the finance ledger it&apos;s checked against.
          The tests decide whether it&apos;s fixed, not the agent. Each run has 12 turns, and the
          whole thing stops for the day when it hits its budget. Finished runs are saved with the SQL
          you wrote, so they can be replayed from a link.
        </p>
      </div>
    </div>
  );
}
