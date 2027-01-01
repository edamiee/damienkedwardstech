"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/require-admin";
import { computeReadingMinutes } from "@/lib/reading-time";
import { callClaudeWithWebSearch } from "@/lib/anthropic";
import { parseAgentDraft, saveAgentDraftPost, type AgentDraft } from "@/lib/agent-draft";
import { deleteRow, saveRow } from "@/lib/admin-rows";
import { resolvePublishedAt, resolveSlug } from "@/lib/publish-state";
import { slugify } from "@/lib/slugify";

// Returns an error for the form to show; redirects away only once saved.
export async function savePost(formData: FormData): Promise<{ error: string }> {
  const admin = await assertAdmin();

  const id = formData.get("id") as string | null;
  const title = String(formData.get("title") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim() || null;
  const bodyMarkdown = String(formData.get("body_markdown") ?? "");
  const coverImageUrl = String(formData.get("cover_image_url") ?? "").trim() || null;
  const tags = String(formData.get("tags") ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const published = formData.get("published") === "on";
  const publishAtRaw = String(formData.get("publish_at") ?? "").trim();
  const publishAt = publishAtRaw ? new Date(publishAtRaw).toISOString() : null;
  const series = String(formData.get("series") ?? "").trim() || null;
  const seriesOrder = Number(formData.get("series_order") ?? 0);
  const isSitePost = formData.get("is_site_post") === "on";

  const { data: existing } = id
    ? await admin.supabase
        .from("posts")
        .select("slug, published, published_at")
        .eq("id", id)
        .maybeSingle()
    : { data: null };
  const slug = resolveSlug(slugify(title), existing);

  const payload = {
    title,
    slug,
    excerpt,
    body_markdown: bodyMarkdown,
    cover_image_url: coverImageUrl,
    tags,
    series,
    series_order: seriesOrder,
    is_site_post: isSitePost,
    reading_minutes: computeReadingMinutes(bodyMarkdown),
    published,
    published_at: resolvePublishedAt(published, publishAt, existing),
    publish_at: publishAt,
    updated_at: new Date().toISOString(),
  };

  const failed = await saveRow(admin.supabase, {
    table: "posts",
    entity: "post",
    id,
    payload,
    summary: `${id ? "Updated" : "Created"} "${title}"${published ? " (published)" : ""}`,
    taken: `another post already uses /writing/${slug}. Change the title.`,
  });
  if (failed) return failed;

  revalidatePath("/admin/posts");
  revalidatePath("/writing");
  redirect("/admin/posts");
}

// Human-in-the-loop research agent: researches the given topic via web
// search and drafts a full post, saved unpublished so nothing goes out
// under Damien's name without review. Redirects into the normal editor
// (with its existing preview-link/publish flow) rather than auto-publishing.
export async function draftPostWithAgent(formData: FormData) {
  const admin = await assertAdmin();

  const topic = String(formData.get("topic") ?? "").trim();
  if (!topic) {
    redirect(`/admin/posts?agent_error=${encodeURIComponent("Enter a topic first.")}`);
  }

  const { data: existing } = await admin.supabase
    .from("posts")
    .select("title")
    .order("published_at", { ascending: false })
    .limit(20);
  const existingTitles = (existing ?? []).map((p) => p.title).join("; ") || "(none yet)";

  const system = `You are drafting a blog post for damienkedwards.tech, an AI & data engineer's professional site. Write in a plain, direct, technically credible voice — no hype, no marketing fluff, no emoji. Research the given topic using web search, then respond with EXACTLY this format and nothing else — no preamble, and never use XML/HTML citation tags like <cite> anywhere in the output, write cited facts as plain prose instead:

TITLE: <title>
EXCERPT: <one sentence>
TAGS: <2-4 lowercase tags, comma-separated>
BODY:
<400-800 words of markdown body using ## subheadings, no leading title heading since the title is separate, no "Sources" section — that's appended separately>

Avoid topics already covered here: ${existingTitles}.`;

  let draft: AgentDraft;
  try {
    const { text, sources } = await callClaudeWithWebSearch(system, `Topic: ${topic}`, 4096, "admin_draft_post", 5);
    draft = parseAgentDraft(text);
    if (sources.length > 0) {
      draft.body_markdown += `\n\n## Sources\n${sources.map((s) => `- [${s.title}](${s.url})`).join("\n")}`;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Draft failed.";
    redirect(`/admin/posts?agent_error=${encodeURIComponent(message)}`);
  }

  const inserted = await saveAgentDraftPost(admin.supabase, draft, "research_agent");
  if (!inserted) {
    redirect(`/admin/posts?agent_error=${encodeURIComponent("Failed to save draft.")}`);
  }

  revalidatePath("/admin/posts");
  redirect(`/admin/posts/${inserted.id}`);
}

export async function deletePost(formData: FormData) {
  const admin = await assertAdmin();

  await deleteRow(admin.supabase, {
    table: "posts",
    entity: "post",
    id: formData.get("id") as string,
    nameColumn: "title",
    describe: (title) => `"${title}"`,
  });

  revalidatePath("/admin/posts");
  revalidatePath("/writing");
  redirect("/admin/posts");
}
