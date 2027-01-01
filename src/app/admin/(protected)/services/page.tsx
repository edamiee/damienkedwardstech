import { createClient } from "@/lib/supabase/server";
import { RowCheckbox, RowForm, rowInput } from "../row-form";
import { saveService, deleteService } from "./actions";

type Service = { id: string; title: string; body: string; sort_order: number; visible: boolean };

function ServiceForm({ service, nextOrder }: { service?: Service; nextOrder?: number }) {
  const input = rowInput(service?.id);
  return (
    <RowForm id={service?.id} save={saveService} remove={deleteService} addLabel="Add card">
      <div className="flex flex-wrap items-center gap-3">
        <input
          name="title"
          placeholder="Title"
          required={!service}
          defaultValue={service?.title}
          className={`w-48 ${input}`}
        />
        <input
          name="sort_order"
          type="number"
          defaultValue={service?.sort_order ?? nextOrder}
          className={`w-20 ${input}`}
        />
        <RowCheckbox name="visible" label="Visible" checked={service?.visible} />
      </div>
      <textarea
        name="body"
        rows={2}
        placeholder="One or two sentences"
        required={!service}
        defaultValue={service?.body}
        className={input}
      />
    </RowForm>
  );
}

export default async function AdminServicesPage() {
  const supabase = await createClient();
  const { data: services } = await supabase
    .from("home_services")
    .select("id, title, body, sort_order, visible")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">&quot;What I do&quot; cards</h1>
      <p className="mt-1 text-sm text-muted">
        The three cards on the homepage, in order.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {(services ?? []).map((service) => (
          <ServiceForm key={service.id} service={service} />
        ))}
      </div>

      <ServiceForm nextOrder={(services?.length ?? 0) * 10} />
    </div>
  );
}
