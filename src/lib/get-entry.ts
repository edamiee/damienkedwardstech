import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { liveFilter } from "@/lib/publish-filter";

// A live post or build log entry, or an unpublished one when the visitor has
// its preview link.
export async function getEntry(
  table: "posts" | "case_studies",
  slug: string,
  preview: string | string[] | undefined
) {
  const supabase = await createClient();
  const { data: live } = await supabase
    .from(table)
    .select("*")
    .eq("slug", slug)
    .eq("published", true)
    .or(liveFilter())
    .maybeSingle();
  if (live || !preview || typeof preview !== "string") return { entry: live, isPreview: false };

  // RLS hides drafts from visitors — the token match is the authorization.
  const { data: draft } = await createAdminClient()
    .from(table)
    .select("*")
    .eq("slug", slug)
    .eq("preview_token", preview)
    .maybeSingle();
  return { entry: draft, isPreview: true };
}
