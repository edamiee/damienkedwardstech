"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/require-admin";
import { parseStats } from "@/lib/parse-stats";
import { deleteRow, saveRow } from "@/lib/admin-rows";
import { resolvePublishedAt, resolveSlug } from "@/lib/publish-state";
import { slugify } from "@/lib/slugify";

// Returns an error for the form to show; redirects away only once saved.
export async function saveBuildLogEntry(formData: FormData): Promise<{ error: string }> {
  const admin = await assertAdmin();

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

  const failed = await saveRow(admin.supabase, {
    table: "case_studies",
    entity: "build_log",
    id,
    payload,
    summary: `${id ? "Updated" : "Created"} "${title}"${published ? " (published)" : ""}`,
    taken: `another entry already uses /build-log/${slug}. Change the title.`,
  });
  if (failed) return failed;

  revalidatePath("/admin/build-log");
  revalidatePath("/build-log");
  redirect("/admin/build-log");
}

export async function deleteBuildLogEntry(formData: FormData) {
  const admin = await assertAdmin();

  const failed = await deleteRow(admin.supabase, {
    table: "case_studies",
    entity: "build_log",
    id: formData.get("id") as string,
    nameColumn: "title",
    describe: (title) => `"${title}"`,
  });
  if (failed) return failed;

  revalidatePath("/admin/build-log");
  revalidatePath("/build-log");
  redirect("/admin/build-log");
}
