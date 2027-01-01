"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { TOPIC_STATUSES, type TopicStatus } from "./status";

export async function setTopicStatus(formData: FormData) {
  const admin = await assertAdmin();

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!id || !TOPIC_STATUSES.includes(status as TopicStatus)) return;

  const { error } = await admin.supabase.from("topic_suggestions").update({ status }).eq("id", id);
  if (error) return { error: `Not saved: ${error.message}` };

  revalidatePath("/admin/topics");
  revalidatePath("/write-next");
}
