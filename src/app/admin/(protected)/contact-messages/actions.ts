"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { CONTACT_MESSAGE_STATUSES, type ContactMessageStatus } from "./status";

export async function setContactMessageStatus(formData: FormData) {
  const admin = await assertAdmin();

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!id || !CONTACT_MESSAGE_STATUSES.includes(status as ContactMessageStatus)) return;

  const { error } = await admin.supabase.from("contact_messages").update({ status }).eq("id", id);
  if (error) return { error: `Not saved: ${error.message}` };

  revalidatePath("/admin/contact-messages");
}
