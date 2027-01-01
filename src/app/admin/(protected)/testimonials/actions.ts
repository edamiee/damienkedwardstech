"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { saveRow, deleteRow } from "@/lib/admin-rows";

export async function saveTestimonial(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string | null;
  const payload = {
    author_name: String(formData.get("author_name") ?? "").trim(),
    author_title: String(formData.get("author_title") ?? "").trim() || null,
    quote: String(formData.get("quote") ?? "").trim(),
    sort_order: Number(formData.get("sort_order") ?? 0),
    visible: formData.get("visible") === "on",
  };

  const failed = await saveRow(admin.supabase, {
    table: "testimonials",
    entity: "testimonial",
    id,
    payload,
    summary: `${id ? "Updated" : "Added"} testimonial from ${payload.author_name}`,
  });
  if (failed) return failed;

  revalidatePath("/admin/testimonials");
  revalidatePath("/");
}

export async function deleteTestimonial(formData: FormData) {
  const admin = await assertAdmin();

  const id = formData.get("id") as string;
  const failed = await deleteRow(admin.supabase, {
    table: "testimonials",
    entity: "testimonial",
    id,
    nameColumn: "author_name",
    describe: (name) => `testimonial from ${name}`,
  });
  if (failed) return failed;

  revalidatePath("/admin/testimonials");
  revalidatePath("/");
}
