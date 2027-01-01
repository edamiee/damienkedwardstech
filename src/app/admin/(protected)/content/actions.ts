"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { SITE_CONTENT_DEFAULTS, type SiteContentKey } from "@/lib/site-content";
import { generateWeeklyInsight, saveWeeklyInsight } from "@/lib/weekly-insight";
import { logContentChange } from "@/lib/audit-log";

function revalidatePublicPages() {
  revalidatePath("/admin/content");
  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/contact");
  revalidatePath("/how-it-works");
  revalidatePath("/mcp-demo");
  revalidatePath("/agent-activity");
  revalidatePath("/ai-ops");
  revalidatePath("/write-next");
  revalidatePath("/connect-your-ai");
  revalidatePath("/", "layout");
}

// Checkboxes post "on" when checked and nothing at all when unchecked,
// unlike the free-text fields this form otherwise loops over generically —
// so these keys need their own true/false mapping.
const CHECKBOX_KEYS: SiteContentKey[] = [
  "chat_enabled",
  "newsletter_capture_enabled",
  "newsletter_sending_enabled",
  "testimonials_enabled",
  "business_inquiry_enabled",
  "mcp_search_enabled",
  "mcp_availability_enabled",
  "mcp_build_log_stats_enabled",
  "mcp_pipeline_patterns_enabled",
];

export async function saveSiteContent(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) throw new Error("Not authorized");

  const keys = Object.keys(SITE_CONTENT_DEFAULTS) as SiteContentKey[];
  const rows = keys.map((key) => ({
    key,
    value: CHECKBOX_KEYS.includes(key)
      ? formData.get(key) === "on"
        ? "true"
        : "false"
      : String(formData.get(key) ?? ""),
    updated_at: new Date().toISOString(),
  }));

  const { error } = await admin.supabase
    .from("site_content")
    .upsert(rows, { onConflict: "key" });
  if (error) throw new Error(`Site content not saved: ${error.message}`);

  await logContentChange({
    source: "admin_ui",
    action: "site_content.update",
    entity_type: "site_content",
    entity_id: null,
    summary: "Updated site content via admin form",
  });

  revalidatePublicPages();
}

export async function regenerateWeeklyInsight() {
  const admin = await requireAdmin();
  if (!admin) throw new Error("Not authorized");

  const insight = await generateWeeklyInsight();
  await saveWeeklyInsight(admin.supabase, insight);

  await logContentChange({
    source: "admin_ui",
    action: "site_content.update",
    entity_type: "site_content",
    entity_id: "weekly_ai_insight",
    summary: "Regenerated the weekly AI note",
  });

  revalidatePublicPages();
}
