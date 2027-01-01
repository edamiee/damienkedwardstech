"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";

export async function addViewer(formData: FormData) {
  const admin = await assertAdmin();

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!email) return;

  const { error } = await admin.supabase.from("project_viewer_invites").upsert({ email, note });
  if (error) return { error: `Not invited: ${error.message}` };

  revalidatePath("/admin/viewers");
}

export async function removeViewer(formData: FormData) {
  const admin = await assertAdmin();

  const email = formData.get("email") as string;
  const { error } = await admin.supabase.from("project_viewer_invites").delete().eq("email", email);
  if (error) return { error: `Not removed: ${error.message}` };

  revalidatePath("/admin/viewers");
}
