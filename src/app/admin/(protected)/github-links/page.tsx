import { createClient } from "@/lib/supabase/server";
import { RowCheckbox, RowForm, rowInput } from "../row-form";
import { saveGithubLink, deleteGithubLink, draftDevLogWithAgent } from "./actions";

type GithubLink = { id: string; label: string; url: string; sort_order: number; visible: boolean };

function GithubLinkForm({ link, nextOrder }: { link?: GithubLink; nextOrder?: number }) {
  const input = rowInput(link?.id);
  return (
    <RowForm
      inline
      id={link?.id}
      save={saveGithubLink}
      remove={deleteGithubLink}
      addLabel="Add repository"
    >
      <input
        name="label"
        placeholder="Label (e.g. arcade-app)"
        required={!link}
        defaultValue={link?.label}
        className={`w-32 ${input}`}
      />
      <input
        name="url"
        placeholder="https://github.com/…"
        required={!link}
        defaultValue={link?.url}
        className={`flex-1 min-w-[200px] ${input}`}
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

export default async function AdminGithubLinksPage({
  searchParams,
}: PageProps<"/admin/github-links">) {
  const { agent_error: agentError } = await searchParams;
  const supabase = await createClient();
  const { data: links } = await supabase
    .from("github_links")
    .select("id, label, url, sort_order, visible")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">GitHub repositories</h1>
      <p className="mt-1 text-sm text-muted">
        Shown on the gated projects page, in order. Add one per repo — the
        project write-up they belong to, or just a repo worth pointing
        signed-in visitors at.
      </p>

      <form
        action={draftDevLogWithAgent}
        className="mt-6 flex flex-col gap-2 rounded-sm border border-dashed border-line p-3"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm">
            Have the agent draft a &quot;what I shipped this week&quot; post from
            recent commits across these repos
          </p>
          <button
            type="submit"
            className="whitespace-nowrap rounded-sm border border-teal px-3 py-1.5 text-sm font-semibold text-teal"
          >
            Draft dev log
          </button>
        </div>
        <p className="text-xs text-muted">
          Saved as an unpublished draft for review — skips entirely if
          there&apos;s no commit activity in the last 7 days.
        </p>
        {typeof agentError === "string" && (
          <p className="text-xs text-rust">{agentError}</p>
        )}
      </form>

      <div className="mt-6 flex flex-col gap-3">
        {(links ?? []).map((link) => (
          <GithubLinkForm key={link.id} link={link} />
        ))}
        {(!links || links.length === 0) && (
          <p className="text-sm text-muted">No repositories linked yet.</p>
        )}
      </div>

      <GithubLinkForm nextOrder={(links?.length ?? 0) * 10} />
    </div>
  );
}
