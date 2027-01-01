"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { saveRow, deleteRow } from "@/lib/admin-rows";

export async function saveNavLink(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string | null;
  const payload = {
    label: String(formData.get("label") ?? "").trim(),
    href: String(formData.get("href") ?? "").trim(),
    sort_order: Number(formData.get("sort_order") ?? 0),
    visible: formData.get("visible") === "on",
  };

  const failed = await saveRow(admin.supabase, {
    table: "nav_links",
    entity: "nav_link",
    id,
    payload,
    summary: `${id ? "Updated" : "Added"} nav link "${payload.label}" → ${payload.href}`,
  });
  if (failed) return failed;

  revalidatePath("/admin/nav");
  revalidatePath("/", "layout");
}

export async function deleteNavLink(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string;
  const failed = await deleteRow(admin.supabase, {
    table: "nav_links",
    entity: "nav_link",
    id,
    nameColumn: "label",
    describe: (name) => `nav link "${name}"`,
  });
  if (failed) return failed;

  revalidatePath("/admin/nav");
  revalidatePath("/", "layout");
}
