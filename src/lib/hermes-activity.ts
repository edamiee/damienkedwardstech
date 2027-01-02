import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { liveFilter } from "@/lib/publish-filter";

export type HermesActivity = {
  title: string;
  href: string;
  updatedAt: string;
};

const AGENT_SOURCES = ["hermes", "agent"];

// Most recently published post or case study that came from the content
// API (i.e. Hermes or another agent), not hand-edited in /admin — used for
// the homepage's "Last published by Hermes" line. Returns null rather than
// a placeholder if nothing agent-sourced has been published yet.
export const getLatestHermesActivity = cache(async (): Promise<HermesActivity | null> => {
  const supabase = createAdminClient();
  const latest = async (table: "posts" | "case_studies", section: string) => {
    const { data } = await supabase
      .from(table)
      .select("title, slug, updated_at")
      .eq("published", true)
      .or(liveFilter())
      .in("source", AGENT_SOURCES)
      .order("updated_at", { ascending: false })
      .limit(1);
    return (data ?? []).map((row) => ({
      title: row.title,
      href: `${section}/${row.slug}`,
      updatedAt: row.updated_at as string,
    }));
  };

  const candidates = await Promise.all([
    latest("posts", "/writing"),
    latest("case_studies", "/build-log"),
  ]);
  return candidates.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
});
