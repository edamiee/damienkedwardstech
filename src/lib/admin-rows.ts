import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logContentChange } from "@/lib/audit-log";

// Updates the row when there's an id, inserts one otherwise, and writes the
// matching audit-log entry. If the database refuses, nothing is logged and
// the reason comes back for the form to show.
export async function saveRow(
  supabase: SupabaseClient,
  row: {
    table: string;
    entity: string;
    id: string | null;
    payload: object;
    summary: string;
    // What to say when another row already has this slug.
    taken?: string;
  }
): Promise<{ error: string } | null> {
  const query = row.id
    ? supabase.from(row.table).update(row.payload).eq("id", row.id)
    : supabase.from(row.table).insert(row.payload);
  const { data: saved, error } = await query.select("id").single();
  if (error) {
    const reason = error.code === "23505" && row.taken ? row.taken : error.message;
    return { error: `Not saved: ${reason}` };
  }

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
) {
  const { data } = await supabase
    .from(row.table)
    .select(row.nameColumn)
    .eq("id", row.id)
    .maybeSingle<Record<string, string>>();
  await supabase.from(row.table).delete().eq("id", row.id);

  await logContentChange({
    source: "admin_ui",
    action: `${row.entity}.delete`,
    entity_type: row.entity,
    entity_id: row.id,
    summary: `Deleted ${row.describe(data?.[row.nameColumn] ?? row.id)}`,
  });
}
