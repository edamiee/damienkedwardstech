"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { SITE_CONTENT_DEFAULTS, type SiteContentKey } from "@/lib/site-content";
import { generateWeeklyInsight, saveWeeklyInsight } from "@/lib/weekly-insight";
import { logContentChange } from "@/lib/audit-log";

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
  const admin = await assertAdmin();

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
  if (error) return { error: `Not saved: ${error.message}` };

  await logContentChange({
    source: "admin_ui",
    action: "site_content.update",
    entity_type: "site_content",
    entity_id: null,
    summary: "Updated site content via admin form",
  });

  revalidatePath("/", "layout");
}

export async function regenerateWeeklyInsight() {
  const admin = await assertAdmin();

  try {
    await saveWeeklyInsight(admin.supabase, await generateWeeklyInsight());
  } catch (err) {
    return { error: `Not regenerated: ${err instanceof Error ? err.message : "unknown error"}` };
  }

  await logContentChange({
    source: "admin_ui",
    action: "site_content.update",
    entity_type: "site_content",
    entity_id: "weekly_ai_insight",
    summary: "Regenerated the weekly AI note",
  });

  revalidatePath("/", "layout");
}
