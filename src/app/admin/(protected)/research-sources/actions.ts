"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { saveRow, deleteRow } from "@/lib/admin-rows";
import { SOURCE_TYPES, VENDORS, type SourceType, type Vendor } from "@/lib/research-findings";

export async function saveResearchSource(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string | null;
  const vendor = String(formData.get("vendor") ?? "").trim();
  const sourceType = String(formData.get("source_type") ?? "").trim();
  if (!VENDORS.includes(vendor as Vendor) || !SOURCE_TYPES.includes(sourceType as SourceType)) {
    return;
  }

  const payload = {
    vendor,
    name: String(formData.get("name") ?? "").trim(),
    source_type: sourceType,
    url: String(formData.get("url") ?? "").trim(),
    poll_cadence_minutes: Number(formData.get("poll_cadence_minutes") ?? 360),
    enabled: formData.get("enabled") === "on",
  };

  const failed = await saveRow(admin.supabase, {
    table: "research_sources",
    entity: "research_source",
    id,
    payload,
    summary: `${id ? "Updated" : "Added"} research source "${payload.name}" (${payload.vendor})`,
  });
  if (failed) return failed;

  revalidatePath("/admin/research-sources");
}

export async function deleteResearchSource(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string;
  const failed = await deleteRow(admin.supabase, {
    table: "research_sources",
    entity: "research_source",
    id,
    nameColumn: "name",
    describe: (name) => `research source "${name}"`,
  });
  if (failed) return failed;

  revalidatePath("/admin/research-sources");
}
