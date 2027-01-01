import "server-only";
import { assertWithinDailyBudget } from "@/lib/ai-budget";
import { estimateCost } from "@/lib/ai-pricing";
import { logAiUsage } from "@/lib/ai-usage";

const MODEL = "claude-sonnet-5";

export type AnthropicBlock = { type: string; [key: string]: unknown };
type AnthropicUsage = {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
  server_tool_use?: { web_search_requests?: number };
};

const WEB_SEARCH_USD = 0.01; // $10 per 1,000 searches, billed on top of tokens

async function logCallFailure(model: string, operation: string, latencyMs: number, err: unknown) {
  await logAiUsage({
    provider: "anthropic",
    model,
    operation,
    status: "error",
    latencyMs,
    errorMessage: err instanceof Error ? err.message : "request failed",
  });
}

// The one place this site calls the Messages API, so it's also the one place
// the daily spend cap is enforced. Server-only: ANTHROPIC_API_KEY never
// reaches the browser.
export async function anthropicRequest(
  body: { max_tokens: number; [key: string]: unknown },
  operation: string,
  options: { model?: string; dailyLimitUsd?: number } = {}
): Promise<{ content: AnthropicBlock[]; stop_reason: string; costUsd: number }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured on the server.");
  }

  const model = options.model ?? MODEL;
  const payload = JSON.stringify({ model, ...body });
  await assertWithinDailyBudget(
    // ~3 characters per token overestimates on purpose.
    estimateCost("anthropic", model, {
      inputTokens: payload.length / 3,
      outputTokens: body.max_tokens,
    }),
    options.dailyLimitUsd
  );

  const started = Date.now();
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: payload,
    });
  } catch (err) {
    await logCallFailure(model, operation, Date.now() - started, err);
    throw err;
  }

  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`Anthropic API error ${res.status}: ${text}`);
    await logCallFailure(model, operation, Date.now() - started, err);
    throw err;
  }

  const data = await res.json();
  const usage = (data.usage ?? {}) as AnthropicUsage;
  const tokens = {
    inputTokens: usage.input_tokens ?? null,
    outputTokens: usage.output_tokens ?? null,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
  };
  const extraCostUsd = (usage.server_tool_use?.web_search_requests ?? 0) * WEB_SEARCH_USD;
  await logAiUsage({
    provider: "anthropic",
    model,
    operation,
    status: "ok",
    latencyMs: Date.now() - started,
    ...tokens,
    extraCostUsd,
  });

  return { ...data, costUsd: (estimateCost("anthropic", model, tokens) ?? 0) + extraCostUsd };
}

// One prompt in, plain text out.
export async function callClaude(
  system: string,
  userPrompt: string,
  maxTokens: number,
  operation: string
) {
  const data = await anthropicRequest(
    { max_tokens: maxTokens, system, messages: [{ role: "user", content: userPrompt }] },
    operation
  );

  const textBlock = data.content.find((b) => b.type === "text" && b.text);
  const text = textBlock?.text as string | undefined;
  if (!text) {
    const reason = data.stop_reason ? ` (stop_reason: ${data.stop_reason})` : "";
    throw new Error(`Empty response from Anthropic${reason}.`);
  }
  return text;
}

// Anthropic's web_search server tool: the API runs searches itself
// (possibly several per request) and returns a final response with
// citations — no client-side tool_use/tool_result loop needed for this one.
export async function callClaudeWithWebSearch(
  system: string,
  userPrompt: string,
  maxTokens: number,
  operation: string,
  maxSearches = 5
): Promise<{ text: string; sources: { url: string; title: string }[] }> {
  const data = await anthropicRequest(
    {
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userPrompt }],
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: maxSearches }],
    },
    operation
  );

  const text = data.content
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("");

  if (!text) {
    throw new Error(`Empty response from Anthropic (stop_reason: ${data.stop_reason}).`);
  }

  const seen = new Set<string>();
  const sources: { url: string; title: string }[] = [];
  for (const block of data.content) {
    if (block.type !== "text" || !Array.isArray(block.citations)) continue;
    for (const citation of block.citations as Record<string, unknown>[]) {
      const url = citation.url as string | undefined;
      if (citation.type === "web_search_result_location" && url && !seen.has(url)) {
        seen.add(url);
        sources.push({ url, title: (citation.title as string) ?? url });
      }
    }
  }

  return { text, sources };
}

export type ToolDefinition = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
};

// Generic client-tool loop: Claude requests a tool call, we run it locally
// (against our own DB/APIs) and feed the result back, repeating until it
// gives a final text answer or maxTurns is hit — the cap exists so a
// confused model can't loop indefinitely burning API calls.
export async function runClaudeToolLoop({
  system,
  userPrompt,
  tools,
  executeTool,
  maxTokens,
  operation,
  maxTurns = 4,
  history = [],
}: {
  system: string;
  userPrompt: string;
  tools: ToolDefinition[];
  executeTool: (name: string, input: Record<string, unknown>) => Promise<string>;
  maxTokens: number;
  operation: string;
  maxTurns?: number;
  history?: { role: "user" | "assistant"; content: string }[];
}): Promise<string> {
  const messages: { role: "user" | "assistant"; content: unknown }[] = [
    ...history,
    { role: "user", content: userPrompt },
  ];

  for (let turn = 0; turn < maxTurns; turn++) {
    const data = await anthropicRequest(
      {
        max_tokens: maxTokens,
        system,
        messages,
        tools,
      },
      operation
    );

    messages.push({ role: "assistant", content: data.content });

    if (data.stop_reason !== "tool_use") {
      const text = data.content
        .filter((b) => b.type === "text" && typeof b.text === "string")
        .map((b) => b.text as string)
        .join("");
      if (!text) {
        throw new Error(`Empty response from Anthropic (stop_reason: ${data.stop_reason}).`);
      }
      return text;
    }

    const toolUses = data.content.filter((b) => b.type === "tool_use");
    const toolResults = await Promise.all(
      toolUses.map(async (block) => {
        let content: string;
        try {
          content = await executeTool(
            block.name as string,
            (block.input as Record<string, unknown>) ?? {}
          );
        } catch (err) {
          content = `Error: ${err instanceof Error ? err.message : "tool failed"}`;
        }
        return { type: "tool_result", tool_use_id: block.id, content };
      })
    );
    messages.push({ role: "user", content: toolResults });
  }

  throw new Error("Tool loop exceeded max turns without a final answer.");
}
