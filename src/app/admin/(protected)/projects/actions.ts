"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { saveRow, deleteRow } from "@/lib/admin-rows";
import { slugify } from "@/lib/slugify";

export async function saveProject(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string | null;
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const url = String(formData.get("url") ?? "").trim();
  const imageUrl = String(formData.get("image_url") ?? "").trim() || null;
  const visible = formData.get("visible") === "on";

  const payload = {
    name,
    slug: slugify(name),
    description,
    url,
    image_url: imageUrl,
    visible,
  };

  await saveRow(admin.supabase, {
    table: "site_projects",
    entity: "project",
    id,
    payload,
    summary: `${id ? "Updated" : "Added"} gated project "${name}"`,
  });

  revalidatePath("/admin/projects");
  revalidatePath("/projects");
}

export async function deleteProject(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string;
  await deleteRow(admin.supabase, {
    table: "site_projects",
    entity: "project",
    id,
    nameColumn: "name",
    describe: (name) => `gated project "${name}"`,
  });

  revalidatePath("/admin/projects");
  revalidatePath("/projects");
}
