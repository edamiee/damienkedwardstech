import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logContentChange } from "@/lib/audit-log";

// null when it worked, otherwise the reason for the form to show.
type Result = Promise<{ error: string } | null>;

// `taken` is what to say when another row already has this slug.
export function notSaved(error: { code: string; message: string }, taken?: string) {
  const reasons: Record<string, string | undefined> = {
    "23505": taken,
    PGRST116: "it no longer exists. Copy your text, then reload.",
  };
  return { error: `Not saved: ${reasons[error.code] ?? error.message}` };
}

// Updates the row when there's an id, inserts one otherwise, and writes the
// matching audit-log entry. Nothing is logged when the database refuses.
export async function saveRow(
  supabase: SupabaseClient,
  row: {
    table: string;
    entity: string;
    id: string | null;
    payload: object;
    summary: string;
    taken?: string;
  }
): Result {
  const query = row.id
    ? supabase.from(row.table).update(row.payload).eq("id", row.id)
    : supabase.from(row.table).insert(row.payload);
  const { data: saved, error } = await query.select("id").single();
  if (error) return notSaved(error, row.taken);

  await logContentChange({
    source: "admin_ui",
    action: `${row.entity}.${row.id ? "update" : "create"}`,
    entity_type: row.entity,
    entity_id: saved.id,
    summary: row.summary,
  });
  return null;
}

// Looks the name up first so the audit log can say what was deleted.
export async function deleteRow(
  supabase: SupabaseClient,
  row: {
    table: string;
    entity: string;
    id: string;
    nameColumn: string;
    describe: (name: string) => string;
  }
): Result {
  const { data } = await supabase
    .from(row.table)
    .select(row.nameColumn)
    .eq("id", row.id)
    .maybeSingle<Record<string, string>>();
  const { error } = await supabase.from(row.table).delete().eq("id", row.id);
  if (error) return { error: `Not deleted: ${error.message}` };

  await logContentChange({
    source: "admin_ui",
    action: `${row.entity}.delete`,
    entity_type: row.entity,
    entity_id: row.id,
    summary: `Deleted ${row.describe(data?.[row.nameColumn] ?? row.id)}`,
  });
  return null;
}
