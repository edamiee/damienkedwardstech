import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCronHealth } from "@/lib/cron-runs";

const SECTIONS = [
  { href: "/admin/posts", label: "Blog posts", table: "posts" },
  { href: "/admin/build-log", label: "Build log", table: "case_studies" },
  { href: "/admin/papers", label: "Writing / documents", table: "papers" },
  { href: "/admin/viewers", label: "Project viewer invites", table: "project_viewer_invites" },
  { href: "/admin/projects", label: "Gated projects", table: "site_projects" },
  { href: "/admin/nav", label: "Navigation links", table: "nav_links" },
  { href: "/admin/services", label: '"What I do" cards', table: "home_services" },
  { href: "/admin/subscribers", label: "Subscribers", table: "subscribers" },
];

export default async function AdminDashboard() {
  const supabase = await createClient();
  const [cronHealth, ...counts] = await Promise.all([
    getCronHealth(),
    ...SECTIONS.map((s) => supabase.from(s.table).select("*", { count: "exact", head: true })),
  ]);

  const failedJobs = cronHealth.filter((job) => job.status === "error");

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">Dashboard</h1>

      {failedJobs.length > 0 && (
        <div className="mt-6 rounded-sm border border-rust bg-surface px-5 py-4">
          <p className="font-medium text-rust">Scheduled jobs failing</p>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {failedJobs.map((job) => (
              <li key={job.name}>
                {job.label}
                <span className="mt-0.5 block break-words font-data text-xs text-muted">
                  {job.detail ?? "No error recorded."}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link
        href="/admin/content"
        className="mt-6 flex items-center justify-between rounded-sm border border-line bg-surface px-5 py-4 hover:border-teal"
      >
        <div>
          <p className="font-medium">Site content</p>
          <p className="mt-0.5 text-sm text-muted">
            Homepage hero, weekly AI note, About page, Contact page, and
            footer tagline.
          </p>
        </div>
        <span className="text-teal">Edit →</span>
      </Link>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((s, i) => (
          <Link
            key={s.href}
            href={s.href}
            className="rounded-sm border border-line bg-surface px-5 py-4 hover:border-teal"
          >
            <p className="text-sm text-muted">{s.label}</p>
            <p className="mt-1 font-data text-2xl">{counts[i].count ?? 0}</p>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted">
        Content can also be created remotely via{" "}
        <code className="font-data">POST /api/admin/content</code> using the{" "}
        <code className="font-data">ADMIN_API_SECRET</code> bearer token —
        the route Hermes or a Claude API call can hit directly.
      </p>
    </div>
  );
}
