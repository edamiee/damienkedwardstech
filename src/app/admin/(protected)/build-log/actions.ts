"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/require-admin";
import { parseStats } from "@/lib/parse-stats";
import { logContentChange } from "@/lib/audit-log";
import { resolvePublishedAt, resolveSlug } from "@/lib/publish-state";

function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Returns an error for the form to show; redirects away only once saved.
export async function saveBuildLogEntry(formData: FormData): Promise<{ error: string }> {
  const admin = await requireAdmin();
  if (!admin) throw new Error("Not authorized");

  const id = formData.get("id") as string | null;
  const title = String(formData.get("title") ?? "").trim();
  const published = formData.get("published") === "on";
  const publishAtRaw = String(formData.get("publish_at") ?? "").trim();
  const publishAt = publishAtRaw ? new Date(publishAtRaw).toISOString() : null;

  const { data: existing } = id
    ? await admin.supabase
        .from("case_studies")
        .select("slug, published, published_at")
        .eq("id", id)
        .maybeSingle()
    : { data: null };
  const slug = resolveSlug(slugify(title), existing);

  const payload = {
    title,
    slug,
    summary: String(formData.get("summary") ?? "").trim() || null,
    problem: String(formData.get("problem") ?? "").trim() || null,
    approach: String(formData.get("approach") ?? "").trim() || null,
    outcome: String(formData.get("outcome") ?? "").trim() || null,
    stack: String(formData.get("stack") ?? "").trim() || null,
    stats: parseStats(String(formData.get("stats_input") ?? "")),
    project_url: String(formData.get("project_url") ?? "").trim() || null,
    published,
    published_at: resolvePublishedAt(published, publishAt, existing),
    publish_at: publishAt,
    updated_at: new Date().toISOString(),
  };

  const query = id
    ? admin.supabase.from("case_studies").update(payload).eq("id", id)
    : admin.supabase.from("case_studies").insert(payload);
  const { data: saved, error } = await query.select("id").single();
  if (error) {
    return {
      error:
        error.code === "23505"
          ? `Not saved: another entry already uses /build-log/${slug}. Change the title.`
          : `Not saved: ${error.message}`,
    };
  }

  await logContentChange({
    source: "admin_ui",
    action: id ? "build_log.update" : "build_log.create",
    entity_type: "build_log",
    entity_id: saved.id,
    summary: `${id ? "Updated" : "Created"} "${title}"${published ? " (published)" : ""}`,
  });

  revalidatePath("/admin/build-log");
  revalidatePath("/build-log");
  redirect("/admin/build-log");
}

export async function deleteBuildLogEntry(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) throw new Error("Not authorized");

  const id = formData.get("id") as string;
  const { data: existing } = await admin.supabase
    .from("case_studies")
    .select("title")
    .eq("id", id)
    .maybeSingle();
  await admin.supabase.from("case_studies").delete().eq("id", id);

  await logContentChange({
    source: "admin_ui",
    action: "build_log.delete",
    entity_type: "build_log",
    entity_id: id,
    summary: `Deleted "${existing?.title ?? id}"`,
  });

  revalidatePath("/admin/build-log");
  revalidatePath("/build-log");
  redirect("/admin/build-log");
}
