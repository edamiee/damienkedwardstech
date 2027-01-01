import { createClient } from "@/lib/supabase/server";
import { RowCheckbox, RowForm, rowInput } from "../row-form";
import { savePaper, deletePaper } from "./actions";

type Paper = { id: string; title: string; description: string | null; url: string; published: boolean };

function PaperForm({ paper }: { paper?: Paper }) {
  const input = rowInput(paper?.id);
  return (
    <RowForm id={paper?.id} save={savePaper} remove={deletePaper} addLabel="Add document">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          name="title"
          placeholder="Title"
          required={!paper}
          defaultValue={paper?.title}
          className={input}
        />
        <input
          name="url"
          placeholder="https://…"
          required={!paper}
          defaultValue={paper?.url}
          className={input}
        />
      </div>
      <input
        name="description"
        placeholder="One-line description"
        defaultValue={paper?.description ?? ""}
        className={input}
      />
      <RowCheckbox name="published" label="Published" checked={paper?.published} />
    </RowForm>
  );
}

export default async function AdminPapersPage() {
  const supabase = await createClient();
  const { data: papers } = await supabase
    .from("papers")
    .select("id, title, description, url, published")
    .order("created_at", { ascending: false });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">Writing / documents</h1>
      <p className="mt-1 text-sm text-muted">
        External links — writeups, case studies, research notes hosted
        elsewhere. Shown alongside blog posts on the Writing page.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {(papers ?? []).map((paper) => (
          <PaperForm key={paper.id} paper={paper} />
        ))}
        {(!papers || papers.length === 0) && (
          <p className="text-sm text-muted">Nothing added yet.</p>
        )}
      </div>

      <PaperForm />
    </div>
  );
}
