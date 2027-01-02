import Link from "next/link";
import type { RelatedItem } from "@/lib/related-content";

// Pieces shared by posts, build log entries and research findings.

export function Chips({ items, className }: { items: string[]; className: string }) {
  if (items.length === 0) return null;
  return (
    <div className={`${className} flex flex-wrap gap-2`}>
      {items.map((item) => (
        <span
          key={item}
          className="rounded-sm border border-line bg-surface px-2.5 py-1 text-[11.5px] text-muted"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

export function Sections({ sections }: { sections: { label: string; body: string | null }[] }) {
  return (
    <div className="mt-10 flex flex-col gap-8">
      {sections.map(
        ({ label, body }) =>
          body && (
            <section key={label} className="border-l-2 border-teal pl-5">
              <h2 className="section-label">{label}</h2>
              <p className="mt-2 max-w-[60ch] whitespace-pre-line text-[15.5px] leading-relaxed text-fg">
                {body}
              </p>
            </section>
          )
      )}
    </div>
  );
}

export function RelatedLinks({ items }: { items: RelatedItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-14 border-t border-line pt-8">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-teal">Related</p>
      <ul className="mt-4 flex flex-col gap-3">
        {items.map((r) => (
          <li key={r.url_path + r.title}>
            <Link href={r.url_path} className="text-[15px] hover:text-teal">
              {r.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
