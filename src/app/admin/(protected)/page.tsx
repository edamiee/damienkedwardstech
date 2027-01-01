import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCronHealth } from "@/lib/cron-runs";

export default async function AdminDashboard() {
  const supabase = await createClient();
  const [
    { count: postCount },
    { count: caseStudyCount },
    { count: paperCount },
    { count: viewerCount },
    { count: projectCount },
    { count: navCount },
    { count: serviceCount },
    { count: subscriberCount },
    cronHealth,
  ] = await Promise.all([
    supabase.from("posts").select("id", { count: "exact", head: true }),
    supabase.from("case_studies").select("id", { count: "exact", head: true }),
    supabase.from("papers").select("id", { count: "exact", head: true }),
    supabase
      .from("project_viewer_invites")
      .select("email", { count: "exact", head: true }),
    supabase.from("site_projects").select("id", { count: "exact", head: true }),
    supabase.from("nav_links").select("id", { count: "exact", head: true }),
    supabase.from("home_services").select("id", { count: "exact", head: true }),
    supabase.from("subscribers").select("email", { count: "exact", head: true }),
    getCronHealth(),
  ]);

  const failedJobs = cronHealth.filter((job) => job.status === "error");

  const sections = [
    { href: "/admin/posts", label: "Blog posts", count: postCount },
    { href: "/admin/build-log", label: "Build log", count: caseStudyCount },
    { href: "/admin/papers", label: "Writing / documents", count: paperCount },
    { href: "/admin/viewers", label: "Project viewer invites", count: viewerCount },
    { href: "/admin/projects", label: "Gated projects", count: projectCount },
    { href: "/admin/nav", label: "Navigation links", count: navCount },
    { href: "/admin/services", label: '"What I do" cards', count: serviceCount },
    { href: "/admin/subscribers", label: "Subscribers", count: subscriberCount },
  ];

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
        {sections.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="rounded-sm border border-line bg-surface px-5 py-4 hover:border-teal"
          >
            <p className="text-sm text-muted">{s.label}</p>
            <p className="mt-1 font-data text-2xl">{s.count ?? 0}</p>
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
