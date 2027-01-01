import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Editable copy for the homepage, About page, footer, and contact page,
// stored in public.site_content as plain key/value rows. Falls back to
// these defaults for any key that hasn't been set yet in /admin/content,
// so the site never shows blank sections.
export const SITE_CONTENT_DEFAULTS = {
  site_name: "Damien K. Edwards",
  home_eyebrow: "Field notes from the data terrain",
  home_heading: "Charting the ground between raw data and working AI systems.",
  home_subheading:
    "I'm Damien Edwards, a freelance AI & data engineer — data pipelines, LLM integrations, and the applied AI features built on top of them. Available for contract and full-time engagements.",
  now_line: "",
  uncharted_heading: "Uncharted",
  uncharted_body: "to see project work, including the Arcade game",
  hermes_activity_label: "Last published by Damien's agent that runs the site —",
  weekly_ai_insight:
    "Checks back every Monday — this note is written fresh each week by Claude and hasn't run yet.",
  // "Title | https://..." pairs, one per line, powering the "Latest in AI"
  // homepage block — same convention as about_elsewhere_links/
  // how_it_works_sources, parsed with parsePairs(). Curated by hand rather
  // than pulled from an RSS feed, since Anthropic doesn't publish one and
  // an auto-pulled feed kept surfacing OpenAI-only results. Deliberately
  // mixed across vendors rather than Anthropic-only — this is a news
  // block, not a Claude ad. Empty value hides the section entirely.
  ai_news_links:
    "Anthropic News | https://www.anthropic.com/news\n" +
    "OpenAI News | https://openai.com/news/\n" +
    "Google DeepMind Blog | https://deepmind.google/discover/blog/\n" +
    "Meta AI Blog | https://ai.meta.com/blog/\n" +
    "Mistral AI News | https://mistral.ai/news\n" +
    "xAI News | https://x.ai/news\n" +
    "Microsoft AI Blog | https://www.microsoft.com/en-us/ai/blog/",
  about_body:
    "I'm Damien Edwards, an AI and data engineer. I build the pipelines that move and shape data, and the AI-powered features that sit on top of it — the parts a business actually depends on, not just a demo.\n\nReplace this paragraph with your real background: past roles, industries you've worked in, the kind of problems you're best at, and what you're looking for next (contract, freelance, full-time — or all three).",
  about_skills:
    "Data pipelines, Python, TypeScript / Next.js, Supabase / Postgres, Claude / LLM integration, ETL & orchestration",
  // One line per "What I do" category, as
  // "Title | body | build-log link title | build-log slug" — same
  // delimited-list convention as how_it_works_sources/_surfaces, extended
  // with two extra fields so each category can point at the entry that
  // actually proves it. Mirrors the three home_services rows (pipelines,
  // llm, features) but isn't read from that table, since the About page
  // needs a longer narrative body than the homepage cards do.
  about_capabilities:
    "Data pipelines | Ingestion, transformation, and orchestration that hold up under real production load — the unglamorous plumbing that decides whether anything built on top of it can be trusted. | A dbt Semantic Layer Over My Own GitHub Activity | a-dbt-semantic-layer-over-my-own-github-activity\n" +
    "AI integration | Wiring Claude and other models into products as features, not demos — tool use, structured output, and small agents scoped to one job, each held to the same audit trail as a human editor. | An Agent Toolkit for Running the Site | an-agent-toolkit-for-running-the-site\n" +
    "Applied AI features | The interface layer on top — the part your users and customers actually touch. Grounded in what's actually published, cited, and honest about what it doesn't know. | Retrieval-Augmented Chat: Ask This Site a Question | retrieval-augmented-chat-ask-this-site-a-question",
  // "Title | https://..." pairs, one per line — same structured-list
  // pattern as how_it_works_sources/_surfaces, parsed with parsePairs().
  // Empty by default so the "Also published elsewhere" section on /about
  // stays hidden until there's actually something to link to.
  about_elsewhere_links: "",
  resume_url: "",
  footer_tagline: "Surveyed with care",
  contact_intro:
    "Open to freelance and contract AI/data engineering work, and to full-time roles. The fastest way to reach me is email.",
  contact_email: "damien.k.edwards@gmail.com",
  contact_linkedin: "",
  chat_enabled: "true",
  chat_header: "Ask about Damien's work",
  chat_subheader: "Answers from published posts & case studies",
  chat_example_question: "What kind of AI projects has Damien worked on?",
  newsletter_capture_enabled: "false",
  newsletter_sending_enabled: "false",
  newsletter_from_email: "",
  testimonials_enabled: "false",
  business_inquiry_enabled: "false",
  business_inquiry_intro:
    "A few extra details up front help me get back to you with something useful instead of a round of clarifying questions.",
  how_it_works_intro:
    "Most of the words on this site were typed by a person. A growing share of them weren't — a handful of Claude-powered agents write and publish here directly, through the same front door as everything else. This page is the map: where content comes from, what happens to it on the way in, and how it gets found again.",
  how_it_works_sources:
    "Site Agent | A Telegram bot (@dames81_bot) with full write access — posts, build log entries, site copy — over a plain HTTP endpoint. The \"Last published by...\" label in the homepage's status bar started as a hardcoded string; a Telegram message rewrote it live, no redeploy.\n" +
    "Admin Agent | A second, separate Telegram bot behind a webhook. Narrower tool set, and only replies to one allowlisted chat — anyone else is silently ignored.\n" +
    "MCP clients | Claude Desktop, Claude Code, or any other MCP-speaking tool, connected straight to this site's own MCP server.\n" +
    "Scheduled agents | A research-and-draft agent, a GitHub activity digest, a content-health checker, a weekly note generator, and a pipeline-pattern research agent that classifies and drafts data-stack findings for review — each a bounded Claude tool loop.\n" +
    "Admin UI | Damien, signed in at /admin — the fallback for anything the agents above don't do, like image uploads or deleting things.",
  how_it_works_surfaces:
    "Public pages | Server-rendered straight from Postgres — no build-time regeneration needed to go live.\n" +
    "Chat widget | pgvector search feeds Claude only what's actually published; answers are grounded and cited, never hallucinated.\n" +
    "/search | The same semantic search as the chat widget, as a plain results page.\n" +
    "MCP server | The same search, plus availability, build-log stats, and curated pipeline/warehouse pattern findings, exposed as tools any MCP client can call — no auth needed for the public tier.\n" +
    "Feeds | /llms.txt, /sitemap.xml, two RSS feeds, and /openapi.json — for the visitors that don't run JS.",
  how_it_works_stack:
    "Next.js 16 (App Router, Vercel)\n" +
    "Supabase — Postgres + pgvector\n" +
    "Anthropic Claude — agents, chat, weekly note\n" +
    "Voyage AI — embeddings\n" +
    "Telegram Bot API\n" +
    "GitHub REST API\n" +
    "Resend — transactional email",
  how_it_works_related_body:
    "Not part of this site's own architecture above, but built the same way — a standalone repo with a real ingest → dbt → semantic layer → BI pipeline over my own GitHub activity, deliberately decoupled from damienkedwardstech's codebase.",
  how_it_works_related_link_title: "A dbt Semantic Layer Over My Own GitHub Activity",
  how_it_works_related_link_slug: "a-dbt-semantic-layer-over-my-own-github-activity",
  // Per-tool kill switch for /api/mcp — each of the three public tools
  // checks its own flag before registering (see src/app/api/mcp/route.ts),
  // default on. Turns the tool off entirely, for every caller: it drops
  // out of tools/list and off the /mcp-demo playground alike, not just
  // one or the other.
  mcp_search_enabled: "true",
  mcp_availability_enabled: "true",
  mcp_build_log_stats_enabled: "true",
  mcp_pipeline_patterns_enabled: "true",
  agent_activity_eyebrow: "Live",
  agent_activity_heading: "Agent activity",
  agent_activity_intro:
    "The write paths that keep this site current, and what each has actually done — pulled straight from the same audit log the admin panel reads, not a curated highlight reel.",
  ai_ops_eyebrow: "Live",
  ai_ops_heading: "AI ops: cost & reliability",
  ai_ops_intro:
    "Every Anthropic and Voyage call this site makes — the chat widget, drafting agents, cron jobs — logged with real token counts, latency, and an estimated cost. Not a curated highlight reel, the actual bill.",
} satisfies Record<string, string>;

export type SiteContentKey = keyof typeof SITE_CONTENT_DEFAULTS;

// Blank means "hide this" for these two; for every other key a blank row
// falls back to its default.
const BLANK_HIDES: SiteContentKey[] = ["ai_news_links", "how_it_works_related_link_slug"];

export function resolveSiteContent(key: SiteContentKey, value: string | null | undefined): string {
  if (value || (value === "" && BLANK_HIDES.includes(key))) return value;
  return SITE_CONTENT_DEFAULTS[key];
}

export const getSiteContent = cache(
  async (): Promise<Record<SiteContentKey, string>> => {
    const supabase = await createClient();
    const { data } = await supabase.from("site_content").select("key, value");

    const result: Record<SiteContentKey, string> = { ...SITE_CONTENT_DEFAULTS };
    for (const row of data ?? []) {
      if (row.key in result) {
        const key = row.key as SiteContentKey;
        result[key] = resolveSiteContent(key, row.value);
      }
    }
    return result;
  }
);

// Lightweight lookup for root layout metadata (browser tab title). Uses the
// admin client rather than getSiteContent()'s cookie-aware one so reading it
// doesn't force every route in the app — including /admin/login and
// /projects/login — into dynamic (non-prerenderable) rendering just to show
// a title. site_name is public content either way.
export const getSiteName = cache(async (): Promise<string> => {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("site_content")
    .select("value")
    .eq("key", "site_name")
    .maybeSingle();

  return data?.value || SITE_CONTENT_DEFAULTS.site_name;
});
