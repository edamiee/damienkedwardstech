import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Everything this site spends on AI in one UTC day, from ai_usage_log.
export const DAILY_LIMIT_USD = 2;

export class DailyBudgetError extends Error {
  constructor(spent: number, limit: number) {
    super(`Daily AI budget reached: $${spent.toFixed(2)} spent of the $${limit.toFixed(2)} limit.`);
    this.name = "DailyBudgetError";
  }
}

const PAGE = 1000; // PostgREST's default row cap per response

async function getTodaySpendUsd(): Promise<number> {
  const supabase = createAdminClient();
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);

  let total = 0;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("ai_usage_log")
      .select("estimated_cost_usd")
      .gte("created_at", midnight.toISOString())
      .order("created_at")
      .range(from, from + PAGE - 1);
    // Fail closed: if spend can't be read, it can't be capped.
    if (error) throw new Error(`Could not read today's AI spend: ${error.message}`);
    for (const row of data) total += Number(row.estimated_cost_usd ?? 0);
    if (data.length < PAGE) return total;
  }
}

// Call before spending. `worstCaseUsd` is the most the next request could
// cost, so one call can't cross the line. Requests in flight at the same
// moment can't see each other's cost yet, so a burst may overshoot by a few
// cents.
export async function assertWithinDailyBudget(
  worstCaseUsd: number | null,
  limitUsd: number = DAILY_LIMIT_USD
): Promise<void> {
  if (worstCaseUsd == null) throw new Error("No pricing for this model, so its spend can't be capped.");
  const spent = await getTodaySpendUsd();
  if (spent + worstCaseUsd > limitUsd) throw new DailyBudgetError(spent, limitUsd);
}
