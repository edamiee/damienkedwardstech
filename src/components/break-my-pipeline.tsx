"use client";

import { useEffect, useRef, useState } from "react";
import { IncidentSteps, OutcomeBanner } from "@/components/incident-steps";
import {
  checkSabotage,
  RAW_TABLES,
  SABOTAGES,
  TESTS,
  type AgentReply,
  type ModelName,
  type Outcome,
  type RawTable,
  type Step,
} from "@/lib/pipeline-lab";
import type { PipelineDb, PipelineStatus } from "@/lib/pipeline-db";

type Phase = "booting" | "ready" | "running" | "done" | "offline";
type Result = { outcome: Outcome; seconds: number; costUsd: number; incidentId: string | null };

// Percent coordinates inside the diagram box.
const NODES: Record<RawTable | ModelName, { x: number; y: number }> = {
  raw_customers: { x: 0, y: 4 },
  raw_orders: { x: 0, y: 40 },
  raw_payments: { x: 0, y: 76 },
  stg_customers: { x: 35, y: 4 },
  stg_orders: { x: 35, y: 40 },
  stg_payments: { x: 35, y: 76 },
  fct_orders: { x: 70, y: 22 },
  daily_revenue: { x: 70, y: 58 },
};
const NODE_W = 30;
const NODE_H = 20;
const EDGES: [keyof typeof NODES, keyof typeof NODES][] = [
  ["raw_customers", "stg_customers"],
  ["raw_orders", "stg_orders"],
  ["raw_payments", "stg_payments"],
  ["stg_customers", "fct_orders"],
  ["stg_orders", "fct_orders"],
  ["stg_payments", "fct_orders"],
  ["fct_orders", "daily_revenue"],
];

function edgePath(from: keyof typeof NODES, to: keyof typeof NODES): string {
  const a = NODES[from];
  const b = NODES[to];
  if (a.x === b.x) return `M${a.x + NODE_W / 2} ${a.y + NODE_H} V${b.y}`;
  const [x1, y1, x2, y2] = [a.x + NODE_W, a.y + NODE_H / 2, b.x, b.y + NODE_H / 2];
  return `M${x1} ${y1} C${x1 + 3} ${y1} ${x2 - 3} ${y2} ${x2} ${y2}`;
}

function PipelineDiagram({
  status,
  sabotaged,
  patched,
}: {
  status: PipelineStatus | null;
  sabotaged: RawTable[];
  patched: string[];
}) {
  function describe(name: keyof typeof NODES): { note: string; bad: boolean } {
    if (!status) return { note: "loading", bad: false };
    if ((RAW_TABLES as readonly string[]).includes(name)) {
      const rows = status.rawRows[name as RawTable];
      const bad = sabotaged.includes(name as RawTable);
      return { note: rows == null ? "gone" : `${rows.toLocaleString("en-US")} rows`, bad };
    }
    const model = name as ModelName;
    if (status.buildErrors[model]) return { note: "won't build", bad: true };
    const failing = status.failures.filter((f) => f.model === model).length;
    if (failing > 0) return { note: `${failing} failing`, bad: true };
    return { note: patched.includes(model) ? "patched" : "passing", bad: false };
  }

  return (
    <div className="relative h-[300px]">
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full text-line"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        {EDGES.map(([from, to]) => (
          <path key={`${from}-${to}`} d={edgePath(from, to)} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {(Object.keys(NODES) as (keyof typeof NODES)[]).map((name) => {
        const { note, bad } = describe(name);
        return (
          <div
            key={name}
            style={{ left: `${NODES[name].x}%`, top: `${NODES[name].y}%`, width: `${NODE_W}%`, height: `${NODE_H}%` }}
            className={`absolute flex flex-col justify-center overflow-hidden rounded-sm border bg-ground px-1 font-data text-[10px] tracking-tight sm:px-2 sm:tracking-normal sm:text-[12px] ${
              bad ? "border-rust" : "border-teal"
            }`}
          >
            <span className="truncate">{name}</span>
            <span className={`truncate text-[10px] sm:text-[11px] ${bad ? "text-rust" : "text-muted"}`}>{note}</span>
          </div>
        );
      })}
    </div>
  );
}

async function post(body: unknown): Promise<AgentReply> {
  const res = await fetch("/api/break-my-pipeline", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "The agent dropped off the call. Try again.");
  return data;
}

async function bootDb(): Promise<PipelineDb> {
  // Loaded on demand so DuckDB never ships with any other page.
  const { PipelineDb } = await import("@/lib/pipeline-db");
  return PipelineDb.boot();
}

export function BreakMyPipeline() {
  const [phase, setPhase] = useState<Phase>("booting");
  const [status, setStatus] = useState<PipelineStatus | null>(null);
  const [attack, setAttack] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [customSql, setCustomSql] = useState("");
  const [copied, setCopied] = useState(false);
  const db = useRef<PipelineDb | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const booted = await bootDb();
        if (cancelled) return booted.close();
        db.current = booted;
        setStatus(await booted.rebuild());
        setPhase("ready");
      } catch (err) {
        console.error("DuckDB failed to start", err);
        if (!cancelled) setPhase("offline");
      }
    })();
    return () => {
      cancelled = true;
      db.current?.close();
    };
  }, []);

  // A fresh database per attack, so nothing leaks from the last one.
  async function reset(): Promise<PipelineDb> {
    db.current?.close();
    db.current = await bootDb();
    return db.current;
  }

  async function launch(sql: string) {
    const problem = checkSabotage(sql);
    if (problem) return setNotice(problem);

    setPhase("running");
    setNotice(null);
    setResult(null);
    setSteps([]);
    setCopied(false);
    setAttack(sql);

    try {
      const pipeline = await reset();
      try {
        await pipeline.sabotage(sql);
      } catch (err) {
        setAttack("");
        setStatus(await pipeline.rebuild());
        setNotice(`DuckDB refused that: ${err instanceof Error ? err.message : err}`);
        return setPhase("ready");
      }

      const broken = await pipeline.rebuild();
      setStatus(broken);
      if (broken.failures.length === 0) {
        setNotice(`All ${TESTS.length} tests still pass, so nobody got paged. Hit it harder.`);
        return setPhase("ready");
      }

      const { report } = await import("@/lib/pipeline-db");
      let reply = await post({ sabotage_sql: sql, test_report: report(broken) });
      while (!reply.outcome) {
        const results: Record<string, string> = {};
        for (const call of reply.calls) {
          setSteps((prev) => [...prev, { name: call.name, input: call.input }]);
          const { result: output, status: next } = await pipeline.execute(call);
          results[call.id] = output;
          if (next) setStatus(next);
          setSteps((prev) => [...prev.slice(0, -1), { ...prev[prev.length - 1], result: output }]);
        }
        reply = await post({ state: reply.state, signature: reply.signature, results });
      }
      if (reply.outcome !== "fixed") {
        const escalation = reply.calls.find((c) => c.name === "escalate");
        if (escalation) setSteps((prev) => [...prev, { name: escalation.name, input: escalation.input }]);
      }
      setResult({
        outcome: reply.outcome,
        seconds: Math.round(reply.durationMs / 1000),
        costUsd: reply.costUsd,
        incidentId: reply.incidentId,
      });
      setPhase("done");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setPhase("ready");
    }
  }

  async function copyReplay(id: string) {
    await navigator.clipboard.writeText(`${window.location.origin}/break-my-pipeline/${id}`);
    setCopied(true);
  }

  if (phase === "offline") {
    return (
      <p className="rounded-sm border border-line bg-surface p-5 text-sm text-muted">
        The in-browser database couldn&apos;t load. Reload the page, or try a browser without a strict content blocker.
      </p>
    );
  }

  const busy = phase === "booting" || phase === "running";
  const patched = steps.filter((s) => s.name === "patch_model").map((s) => String(s.input.model));

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {SABOTAGES.map((s) => (
          <button
            key={s.id}
            onClick={() => launch(s.sql)}
            disabled={busy}
            className={`rounded-sm border px-3.5 py-2 text-sm font-semibold ${
              attack === s.sql
                ? "border-rust bg-rust text-ground"
                : "border-line bg-surface hover:border-rust disabled:opacity-60"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-teal hover:underline">Write your own sabotage in SQL</summary>
        <form
          className="mt-3 flex flex-col items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            launch(customSql.trim());
          }}
        >
          <label htmlFor="custom-sql" className="text-[13px] text-muted">
            Anything goes on raw_customers, raw_orders and raw_payments. Leave enough behind for a fix to be possible,
            or it won&apos;t count.
          </label>
          <textarea
            id="custom-sql"
            value={customSql}
            onChange={(e) => setCustomSql(e.target.value)}
            rows={3}
            spellCheck={false}
            placeholder="update raw_orders set status = upper(status) where order_id > 600"
            className="w-full rounded-sm border border-line bg-ground px-3 py-2 font-data text-[13px] text-fg placeholder:text-muted focus:border-teal focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-sm bg-rust px-4 py-2 text-sm font-semibold text-ground disabled:opacity-60"
          >
            Break it
          </button>
        </form>
      </details>

      {notice && (
        <p role="alert" className="mt-4 text-sm text-rust">
          {notice}
        </p>
      )}

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-sm border border-line bg-surface p-4 sm:p-5">
          <h2 className="mb-4 font-display text-lg">The pipeline</h2>
          <PipelineDiagram
            status={status}
            sabotaged={RAW_TABLES.filter((t) => attack.toLowerCase().includes(t))}
            patched={patched}
          />
          {attack && (
            <pre className="mt-4 overflow-x-auto border-t border-line pt-3 font-data text-[11.5px] leading-relaxed text-rust">
              {attack}
            </pre>
          )}
        </section>

        <section className="min-w-0 rounded-sm border border-line bg-surface p-4 sm:p-5">
          <h2 className="mb-4 font-display text-lg">The agent on call</h2>
          <IncidentSteps steps={steps} />
          <p aria-live="polite" className="text-sm text-muted">
            {phase === "booting" && "Starting a database in your browser (about 6 MB)…"}
            {phase === "ready" && steps.length === 0 && "All quiet. Pick a way to break it."}
            {phase === "running" && (steps.length === 0 ? "Paged. Reading the failing tests…" : "Thinking…")}
          </p>
          {result && (
            <div className="mt-3">
              <OutcomeBanner {...result}>
                {result.incidentId && (
                  <button onClick={() => copyReplay(result.incidentId!)} className="font-semibold underline">
                    {copied ? "Link copied" : "Copy replay link"}
                  </button>
                )}
              </OutcomeBanner>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
