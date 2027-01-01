import { NextResponse, type NextRequest } from "next/server";
import { DailyBudgetError } from "@/lib/ai-budget";
import { BadRunError, continueRun, startRun } from "@/lib/pipeline-agent";
import { checkSabotage, SABOTAGES } from "@/lib/pipeline-lab";

export const maxDuration = 60;

// Same naive per-IP limiter shape as /api/chat. New runs are limited harder
// than turns within one, since each run is up to 12 model calls.
const WINDOW_MS = 10 * 60_000;
const LIMITS = { start: 6, turn: 80 };
const requestLog = new Map<string, number[]>();

function isRateLimited(kind: keyof typeof LIMITS, ip: string): boolean {
  const key = `${kind}:${ip}`;
  const now = Date.now();
  const timestamps = (requestLog.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  timestamps.push(now);
  requestLog.set(key, timestamps);
  return timestamps.length > LIMITS[kind];
}

// One agent turn. The pipeline runs in the visitor's browser, so Claude's
// tool calls go back to it to execute and the results come in on the next
// request. Start with { sabotage_sql, test_report }, continue with
// { state, signature, results }.
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const continuing = typeof body.state === "string" && typeof body.signature === "string";
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (isRateLimited(continuing ? "turn" : "start", ip)) {
    return NextResponse.json({ error: "That's a lot of sabotage. Try again in a few minutes." }, { status: 429 });
  }

  try {
    if (continuing) {
      const results = (body.results ?? {}) as Record<string, string>;
      return NextResponse.json(await continueRun(body.state as string, body.signature as string, results));
    }

    const sql = String(body.sabotage_sql ?? "").trim();
    const report = String(body.test_report ?? "").trim();
    const problem = checkSabotage(sql);
    if (problem || !report) {
      return NextResponse.json({ error: problem ?? "test_report is required" }, { status: 400 });
    }
    const label = SABOTAGES.find((s) => s.sql === sql)?.label ?? "Custom SQL";
    return NextResponse.json(await startRun({ label, sql }, report));
  } catch (err) {
    if (err instanceof BadRunError) return NextResponse.json({ error: err.message }, { status: 400 });
    if (err instanceof DailyBudgetError) {
      return NextResponse.json(
        { error: "The agent has used up today's AI budget. Come back tomorrow for round two." },
        { status: 503 }
      );
    }
    console.error("break-my-pipeline turn failed", err);
    return NextResponse.json({ error: "The agent dropped off the call. Try again." }, { status: 502 });
  }
}
