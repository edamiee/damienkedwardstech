import { createAdminClient } from "@/lib/supabase/admin";
import { liveFilter } from "@/lib/publish-filter";
import { socialCard } from "@/components/brand-images";

export const alt = "Build log";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createAdminClient();
  const { data: cs } = await supabase
    .from("case_studies")
    .select("title")
    .eq("slug", slug)
    .eq("published", true)
    .or(liveFilter())
    .maybeSingle();

  return socialCard("Build log", cs?.title ?? "Build log");
}
