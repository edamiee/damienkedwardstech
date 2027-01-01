import { createClient } from "@/lib/supabase/server";
import { RowCheckbox, RowForm, rowInput } from "../row-form";
import { saveNavLink, deleteNavLink } from "./actions";

type NavLink = { id: string; label: string; href: string; sort_order: number; visible: boolean };

function NavLinkForm({ link, nextOrder }: { link?: NavLink; nextOrder?: number }) {
  const input = rowInput(link?.id);
  return (
    <RowForm inline id={link?.id} save={saveNavLink} remove={deleteNavLink} addLabel="Add link">
      <input
        name="label"
        placeholder="Label"
        required={!link}
        defaultValue={link?.label}
        className={`w-32 ${input}`}
      />
      <input
        name="href"
        placeholder="/path"
        required={!link}
        defaultValue={link?.href}
        className={`flex-1 min-w-[160px] ${input}`}
      />
      <input
        name="sort_order"
        type="number"
        defaultValue={link?.sort_order ?? nextOrder}
        className={`w-20 ${input}`}
      />
      <RowCheckbox name="visible" label="Visible" checked={link?.visible} />
    </RowForm>
  );
}

export default async function AdminNavPage() {
  const supabase = await createClient();
  const { data: links } = await supabase
    .from("nav_links")
    .select("id, label, href, sort_order, visible")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">Navigation</h1>
      <p className="mt-1 text-sm text-muted">
        Shown left-to-right in the header, in order. The link pointing to{" "}
        <code className="font-data">/projects</code> automatically gets the
        lock flag.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {(links ?? []).map((link) => (
          <NavLinkForm key={link.id} link={link} />
        ))}
      </div>

      <NavLinkForm nextOrder={(links?.length ?? 0) * 10} />
    </div>
  );
}
