"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { reindexContentEmbeddings } from "@/lib/chat-index";

export async function reindexAction() {
  await assertAdmin();

  let chunks: number;
  try {
    ({ chunks } = await reindexContentEmbeddings());
  } catch (err) {
    return { error: `Not rebuilt: ${err instanceof Error ? err.message : "unknown error"}` };
  }
  redirect(`/admin/chat-index?indexed=${chunks}`);
}

// Promotes a content gap into a public /write-next topic. The title is
// admin-edited (defaults to the gap's raw question in the form) rather than
// published verbatim — see supabase/migrations/0029_topic_suggestions.sql.
export async function publishTopic(formData: FormData) {
  const admin = await assertAdmin();

  const title = String(formData.get("title") ?? "").trim();
  const sourceGapQuestion = String(formData.get("source_gap_question") ?? "").trim();
  if (!title) return;

  const { error } = await admin.supabase.from("topic_suggestions").insert({
    title,
    source_gap_question: sourceGapQuestion || null,
  });
  if (error) return { error: `Not published: ${error.message}` };

  revalidatePath("/admin/chat-index");
  revalidatePath("/admin/topics");
  revalidatePath("/write-next");
}
