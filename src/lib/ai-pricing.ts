// List pricing, not exact billing. Anthropic rates checked 2027-01-01, Voyage
// 2026-08-10 (docs.voyageai.com/docs/pricing). The daily spend cap in
// src/lib/ai-budget.ts is only as accurate as these numbers.
export const PRICING = {
  anthropic: {
    "claude-sonnet-5": { inputPerM: 2, outputPerM: 10 },
  },
  voyage: {
    "voyage-4": { perM: 0.06 },
  },
} as const;

export function estimateCost(
  provider: "anthropic" | "voyage",
  model: string,
  usage: {
    inputTokens?: number | null; // uncached input only, as the API reports it
    outputTokens?: number | null;
    totalTokens?: number | null;
    cacheReadTokens?: number | null;
    cacheWriteTokens?: number | null;
  }
): number | null {
  if (provider === "anthropic") {
    const rates = (PRICING.anthropic as Record<string, { inputPerM: number; outputPerM: number }>)[model];
    if (!rates || usage.inputTokens == null || usage.outputTokens == null) return null;
    // Cache reads bill at 0.1x the input rate, 5-minute cache writes at 1.25x.
    const input =
      usage.inputTokens + (usage.cacheReadTokens ?? 0) * 0.1 + (usage.cacheWriteTokens ?? 0) * 1.25;
    return (input / 1_000_000) * rates.inputPerM + (usage.outputTokens / 1_000_000) * rates.outputPerM;
  }

  const rates = (PRICING.voyage as Record<string, { perM: number }>)[model];
  if (!rates || usage.totalTokens == null) return null;
  return (usage.totalTokens / 1_000_000) * rates.perM;
}
