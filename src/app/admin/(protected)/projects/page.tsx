import { createClient } from "@/lib/supabase/server";
import { RowCheckbox, RowForm, rowInput } from "../row-form";
import { saveProject, deleteProject } from "./actions";

type Project = {
  id: string;
  name: string;
  description: string | null;
  url: string;
  visible: boolean;
  image_url: string | null;
};

function ProjectForm({ project }: { project?: Project }) {
  const input = rowInput(project?.id);
  return (
    <RowForm id={project?.id} save={saveProject} remove={deleteProject} addLabel="Add project">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          name="name"
          placeholder="Name"
          required={!project}
          defaultValue={project?.name}
          className={input}
        />
        <input
          name="url"
          placeholder="https://…"
          required={!project}
          defaultValue={project?.url}
          className={input}
        />
      </div>
      <input
        name="description"
        placeholder="One-line description"
        defaultValue={project?.description ?? ""}
        className={input}
      />
      <input
        name="image_url"
        type="url"
        placeholder="Screenshot URL (optional)"
        defaultValue={project?.image_url ?? ""}
        className={input}
      />
      <RowCheckbox name="visible" label="Visible" checked={project?.visible} />
    </RowForm>
  );
}

export default async function AdminProjectsPage() {
  const supabase = await createClient();
  const { data: projects } = await supabase
    .from("site_projects")
    .select("id, name, description, url, visible, image_url")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">Gated projects</h1>
      <p className="mt-1 text-sm text-muted">
        Listed at /projects for signed-in admins and invited viewers — e.g.
        the Arcade game, and whatever you add next.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {(projects ?? []).map((p) => (
          <ProjectForm key={p.id} project={p} />
        ))}
        {(!projects || projects.length === 0) && (
          <p className="text-sm text-muted">Nothing added yet.</p>
        )}
      </div>

      <ProjectForm />
    </div>
  );
}
