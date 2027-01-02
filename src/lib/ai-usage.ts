import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { estimateCost } from "@/lib/ai-pricing";

// Fire-and-forget logging for every Anthropic/Voyage call, mirroring
// recordCronRun's swallow-errors shape (src/lib/cron-runs.ts) — a logging
// failure should never break the request that triggered it.
export async function logAiUsage(params: {
  provider: "anthropic" | "voyage";
  model: string;
  operation: string;
  status: "ok" | "error";
  latencyMs: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  cacheReadTokens?: number | null;
  cacheWriteTokens?: number | null;
  extraCostUsd?: number;
  errorMessage?: string | null;
}): Promise<void> {
  try {
    const supabase = createAdminClient();
    const tokenCost = estimateCost(params.provider, params.model, params);
    const { error } = await supabase.from("ai_usage_log").insert({
      provider: params.provider,
      model: params.model,
      operation: params.operation,
      status: params.status,
      latency_ms: params.latencyMs,
      input_tokens:
        params.inputTokens == null
          ? null
          : params.inputTokens + (params.cacheReadTokens ?? 0) + (params.cacheWriteTokens ?? 0),
      output_tokens: params.outputTokens ?? null,
      total_tokens: params.totalTokens ?? null,
      estimated_cost_usd: tokenCost == null ? null : tokenCost + (params.extraCostUsd ?? 0),
      error_message: params.errorMessage ?? null,
    });
    // supabase-js returns errors rather than throwing them. An unlogged call
    // is also invisible to the daily spend cap, so make it loud.
    if (error) console.error("failed to log AI usage", params.operation, error);
  } catch (err) {
    console.error("failed to log AI usage", params.operation, err);
  }
}

type UsageRow = {
  provider: "anthropic" | "voyage";
  operation: string;
  status: "ok" | "error";
  latency_ms: number;
  estimated_cost_usd: number | null;
  created_at: string;
};

const totals = (rows: UsageRow[]) => ({
  calls: rows.length,
  costUsd: rows.reduce((sum, row) => sum + (row.estimated_cost_usd ?? 0), 0),
});

// One entry per provider or operation, costliest first.
const totalsBy = (rows: UsageRow[], key: "provider" | "operation") =>
  [...new Set(rows.map((row) => row[key]))]
    .map((name) => ({ name, ...totals(rows.filter((row) => row[key] === name)) }))
    .sort((a, b) => b.costUsd - a.costUsd);

// Powers the public /ai-ops page. In-memory aggregation over a capped
// recent window, same style as chat-index's groupGaps() — no SQL group by
// needed at this scale.
export const getAiOpsSummary = cache(async () => {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("ai_usage_log")
    .select("provider, operation, status, latency_ms, estimated_cost_usd, created_at")
    .order("created_at", { ascending: false })
    .limit(10000);

  const rows = (data ?? []) as UsageRow[];
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recent = rows.filter((row) => new Date(row.created_at).getTime() >= cutoff);
  const average = (value: (row: UsageRow) => number) =>
    recent.length > 0 ? recent.reduce((sum, row) => sum + value(row), 0) / recent.length : null;

  return {
    allTime: { ...totals(rows), byProvider: totalsBy(rows, "provider") },
    last30d: {
      ...totals(recent),
      successRate: average((row) => (row.status === "ok" ? 1 : 0)),
      avgLatencyMs: Math.round(average((row) => row.latency_ms) ?? 0),
    },
    byOperation: totalsBy(rows, "operation"),
  };
});
