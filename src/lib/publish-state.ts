type PublishState = { published: boolean; published_at: string | null };

function isLive(row: PublishState | null | undefined): row is PublishState & { published_at: string } {
  return Boolean(row?.published && row.published_at && new Date(row.published_at) <= new Date());
}

// Editing something already live keeps its original date, so fixing a typo
// doesn't push it back to the top of /writing and the RSS feeds.
export function resolvePublishedAt(
  published: boolean,
  publishAt: string | null,
  existing?: PublishState | null
): string | null {
  if (!published) return null;
  if (publishAt) return publishAt;
  return isLive(existing) ? existing.published_at : new Date().toISOString();
}

// A live entry keeps its URL when the title changes, so old links still work.
export function resolveSlug(
  titleSlug: string,
  existing?: (PublishState & { slug: string }) | null
): string {
  return isLive(existing) ? existing.slug : titleSlug;
}
