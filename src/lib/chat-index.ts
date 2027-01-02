import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { embedTexts, VoyageRateLimitError } from "@/lib/voyage";
import { chunkText } from "@/lib/chunk-text";
import { liveFilter } from "@/lib/publish-filter";

type EmbeddingRow = {
  source_type: "post" | "paper" | "build_log" | "project" | "research_finding";
  source_id: string;
  title: string;
  url_path: string;
  chunk_text: string;
  is_site_post: boolean;
};

// Voyage's free tier allows 3 requests and 10K tokens a minute. Small batches
// fit under the token limit, and a throttled one waits for the next window.
const MAX_BATCH_CHARS = 12_000; // about 2,600 tokens
const RATE_LIMIT_WAIT_MS = 21_000;
const MAX_ATTEMPTS = 4;

// Matches the table's unique constraint: one row per chunk of each source.
const chunkKey = (r: Pick<EmbeddingRow, "source_type" | "source_id" | "chunk_text">) =>
  `${r.source_type}:${r.source_id}:${r.chunk_text}`;

function toBatches(rows: EmbeddingRow[]): EmbeddingRow[][] {
  const batches: EmbeddingRow[][] = [];
  let chars = Infinity;
  for (const row of rows) {
    if (chars + row.chunk_text.length > MAX_BATCH_CHARS) {
      batches.push([]);
      chars = 0;
    }
    batches[batches.length - 1].push(row);
    chars += row.chunk_text.length;
  }
  return batches;
}

async function embedWithRetry(texts: string[]): Promise<number[][]> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await embedTexts(texts, "document", "reindex");
    } catch (err) {
      if (!(err instanceof VoyageRateLimitError) || attempt === MAX_ATTEMPTS) throw err;
      await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_WAIT_MS));
    }
  }
}

// Syncs public.content_embeddings with every currently-published post,
// paper, and case study, plus a teaser (name + description only, never the
// URL) for each visible gated project. Run from /admin/chat-index whenever
// content changes — there's no automatic trigger, so a stale index just
// means the chat answers from slightly older content, not broken content.
//
// Only new or changed chunks are embedded, and old ones are removed last, so a
// failure partway through leaves the chat with everything it already had.
export async function reindexContentEmbeddings(): Promise<{ chunks: number; embedded: number }> {
  const supabase = createAdminClient();

  const results = await Promise.all([
    supabase
      .from("posts")
      .select("id, slug, title, body_markdown, is_site_post")
      .eq("published", true)
      .or(liveFilter()),
    supabase.from("papers").select("id, title, description, url").eq("published", true),
    supabase
      .from("case_studies")
      .select("id, slug, title, summary, problem, approach, outcome")
      .eq("published", true)
      .or(liveFilter()),
    supabase.from("site_projects").select("id, name, description").eq("visible", true),
    supabase
      .from("research_findings")
      .select("id, slug, title, what_changed, why_it_matters")
      .eq("status", "approved"),
    supabase
      .from("content_embeddings")
      .select("id, source_type, source_id, title, url_path, chunk_text, is_site_post"),
  ]);
  // A failed read looks like "nothing published", which would empty the index.
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  const [
    { data: posts },
    { data: papers },
    { data: caseStudies },
    { data: projects },
    { data: findings },
    { data: existing },
  ] = results;

  const rows: EmbeddingRow[] = [];

  for (const post of posts ?? []) {
    for (const chunk of chunkText(post.body_markdown)) {
      rows.push({
        source_type: "post",
        source_id: post.id,
        title: post.title,
        url_path: `/writing/${post.slug}`,
        chunk_text: chunk,
        is_site_post: post.is_site_post,
      });
    }
  }

  for (const paper of papers ?? []) {
    const text = [paper.title, paper.description].filter(Boolean).join("\n\n");
    if (text) {
      rows.push({
        source_type: "paper",
        source_id: paper.id,
        title: paper.title,
        url_path: paper.url,
        chunk_text: text,
        is_site_post: false,
      });
    }
  }

  for (const cs of caseStudies ?? []) {
    const text = [cs.summary, cs.problem, cs.approach, cs.outcome].filter(Boolean).join("\n\n");
    for (const chunk of chunkText(text)) {
      rows.push({
        source_type: "build_log",
        source_id: cs.id,
        title: cs.title,
        url_path: `/build-log/${cs.slug}`,
        chunk_text: chunk,
        is_site_post: false,
      });
    }
  }

  // Gated projects are teased, not fully indexed: only name + description
  // go in, never the project's real URL, and url_path points at the
  // sign-in-gated /projects listing rather than the project itself — so
  // the chat can say a project exists without handing out its link to
  // anyone who didn't sign in.
  for (const project of projects ?? []) {
    const text = [project.name, project.description].filter(Boolean).join("\n\n");
    if (text) {
      rows.push({
        source_type: "project",
        source_id: project.id,
        title: project.name,
        url_path: "/projects",
        chunk_text: text,
        is_site_post: false,
      });
    }
  }

  // Research findings — same "only published rows get embedded" rule as
  // everything else above. Unlike the others, these don't get a full-post
  // treatment: what_changed + why_it_matters together are already the
  // citable content, so they're chunked as one block rather than a
  // long-form body.
  for (const finding of findings ?? []) {
    const text = [finding.what_changed, finding.why_it_matters].join("\n\n");
    for (const chunk of chunkText(text)) {
      rows.push({
        source_type: "research_finding",
        source_id: finding.id,
        title: finding.title,
        url_path: `/research/${finding.slug}`,
        chunk_text: chunk,
        is_site_post: false,
      });
    }
  }

  const wanted = new Map(rows.map((r) => [chunkKey(r), r]));
  const current = new Map((existing ?? []).map((r) => [chunkKey(r), r]));

  const changed = [...wanted].flatMap(([key, row]) => {
    const old = current.get(key);
    const same =
      old?.title === row.title && old.url_path === row.url_path && old.is_site_post === row.is_site_post;
    return same ? [] : [row];
  });

  for (const batch of toBatches(changed)) {
    const embeddings = await embedWithRetry(batch.map((r) => r.chunk_text));
    const { error } = await supabase.from("content_embeddings").upsert(
      batch.map((r, i) => ({ ...r, embedding: embeddings[i] })),
      { onConflict: "source_type,source_id,chunk_text" }
    );
    if (error) throw new Error(error.message);
  }

  const staleIds = [...current].filter(([key]) => !wanted.has(key)).map(([, r]) => r.id);
  if (staleIds.length > 0) {
    const { error } = await supabase.from("content_embeddings").delete().in("id", staleIds);
    if (error) throw new Error(error.message);
  }

  return { chunks: wanted.size, embedded: changed.length };
}
