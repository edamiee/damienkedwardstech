import { createClient } from "@/lib/supabase/server";
import { RowCheckbox, RowForm, rowInput } from "../row-form";
import { saveTestimonial, deleteTestimonial } from "./actions";

type Testimonial = {
  id: string;
  author_name: string;
  author_title: string | null;
  quote: string;
  sort_order: number;
  visible: boolean;
};

function TestimonialForm({ row, nextOrder }: { row?: Testimonial; nextOrder?: number }) {
  const input = rowInput(row?.id);
  return (
    <RowForm
      id={row?.id}
      save={saveTestimonial}
      remove={deleteTestimonial}
      addLabel="Add testimonial"
    >
      <div className="flex flex-wrap items-center gap-3">
        <input
          name="author_name"
          placeholder="Name"
          required={!row}
          defaultValue={row?.author_name}
          className={`w-40 ${input}`}
        />
        <input
          name="author_title"
          placeholder="Title / company"
          defaultValue={row?.author_title ?? ""}
          className={`w-52 ${input}`}
        />
        <input
          name="sort_order"
          type="number"
          defaultValue={row?.sort_order ?? nextOrder}
          className={`w-20 ${input}`}
        />
        <RowCheckbox name="visible" label="Visible" checked={row?.visible} />
      </div>
      <textarea
        name="quote"
        rows={2}
        placeholder="What they said"
        required={!row}
        defaultValue={row?.quote}
        className={input}
      />
    </RowForm>
  );
}

export default async function AdminTestimonialsPage() {
  const supabase = await createClient();
  const { data: testimonials } = await supabase
    .from("testimonials")
    .select("id, author_name, author_title, quote, sort_order, visible")
    .order("sort_order", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">Testimonials</h1>
      <p className="mt-1 text-sm text-muted">
        Shown on the homepage when enabled — toggle it on at{" "}
        <a href="/admin/content" className="text-teal hover:underline">
          Site content
        </a>
        .
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {(testimonials ?? []).map((t) => (
          <TestimonialForm key={t.id} row={t} />
        ))}
      </div>

      <TestimonialForm nextOrder={(testimonials?.length ?? 0) * 10} />
    </div>
  );
}
