"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/require-admin";
import { approveFinding, discardFinding } from "@/lib/research-findings";
import { DISCARD_REASONS, type DiscardReason } from "@/lib/discard-reasons";

export async function approveFindingAction(formData: FormData) {
  const admin = await assertAdmin();

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  const failed = await approveFinding(id, admin.user.email ?? "admin");
  if (failed) return failed;

  revalidatePath("/admin/research-findings");
  revalidatePath("/research");
}

export async function discardFindingAction(formData: FormData) {
  const admin = await assertAdmin();

  const id = String(formData.get("id") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!id || !DISCARD_REASONS.includes(reason as DiscardReason)) return;

  const failed = await discardFinding(id, reason as DiscardReason, admin.user.email ?? "admin");
  if (failed) return failed;

  revalidatePath("/admin/research-findings");
}
