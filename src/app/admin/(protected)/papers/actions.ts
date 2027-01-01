"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { notSaved } from "@/lib/admin-rows";
import { resolvePublishedAt } from "@/lib/publish-state";
import { slugify } from "@/lib/slugify";

export async function savePaper(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string | null;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const url = String(formData.get("url") ?? "").trim();
  const published = formData.get("published") === "on";

  const { data: existing } = id
    ? await admin.supabase
        .from("papers")
        .select("published, published_at")
        .eq("id", id)
        .maybeSingle()
    : { data: null };

  const payload = {
    title,
    slug: slugify(title),
    description,
    url,
    published,
    published_at: resolvePublishedAt(published, null, existing),
  };

  // Not saveRow(): it writes to the log on the public /agent-activity page,
  // which would show the titles of unpublished documents.
  const query = id
    ? admin.supabase.from("papers").update(payload).eq("id", id)
    : admin.supabase.from("papers").insert(payload);
  const { error } = await query.select("id").single();
  if (error) return notSaved(error, "another document already has this title. Change it.");

  revalidatePath("/admin/papers");
  revalidatePath("/writing");
}

export async function deletePaper(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string;
  const { error } = await admin.supabase.from("papers").delete().eq("id", id);
  if (error) return { error: `Not deleted: ${error.message}` };

  revalidatePath("/admin/papers");
  revalidatePath("/writing");
}
