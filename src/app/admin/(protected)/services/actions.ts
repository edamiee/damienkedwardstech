"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { saveRow, deleteRow } from "@/lib/admin-rows";

export async function saveService(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string | null;
  const payload = {
    title: String(formData.get("title") ?? "").trim(),
    body: String(formData.get("body") ?? "").trim(),
    sort_order: Number(formData.get("sort_order") ?? 0),
    visible: formData.get("visible") === "on",
  };

  const failed = await saveRow(admin.supabase, {
    table: "home_services",
    entity: "service",
    id,
    payload,
    summary: `${id ? "Updated" : "Added"} service card "${payload.title}"`,
  });
  if (failed) return failed;

  revalidatePath("/admin/services");
  revalidatePath("/");
}

export async function deleteService(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string;
  const failed = await deleteRow(admin.supabase, {
    table: "home_services",
    entity: "service",
    id,
    nameColumn: "title",
    describe: (name) => `service card "${name}"`,
  });
  if (failed) return failed;

  revalidatePath("/admin/services");
  revalidatePath("/");
}
