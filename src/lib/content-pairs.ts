export type ContentPair = { title: string; detail: string };

export type CapabilityEntry = {
  title: string;
  body: string;
  linkTitle: string;
  slug: string;
};

// Splits an admin-editable list, one item per line or comma-separated.
export function splitList(raw: string | null, separator = "\n"): string[] {
  return (raw ?? "")
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);
}

// Shared by any admin-editable "Title | detail" list stored as one pair per
// line in a site_content value (see how_it_works_sources/_surfaces and
// about_elsewhere_links) — a real structured list without needing a
// bespoke editor or a new table.
export function parsePairs(raw: string): ContentPair[] {
  return splitList(raw).map((line) => {
    const [title, ...rest] = line.split("|");
    return { title: title.trim(), detail: rest.join("|").trim() };
  });
}

// Same one-line-per-entry convention as parsePairs, extended with the two
// extra fields (see about_capabilities): "Title | body | link title | slug".
export function parseCapabilities(raw: string): CapabilityEntry[] {
  return splitList(raw).map((line) => {
    const [title, body = "", linkTitle = "", slug = ""] = line.split("|").map((s) => s.trim());
    return { title, body, linkTitle, slug };
  });
}

export type InlineSegment = { text: string; href?: string };

// Minimal [text](url) support for prose fields (see about_body) that don't
// warrant pulling in the full markdown renderer used for posts.
export function parseInlineLinks(text: string): InlineSegment[] {
  return text
    .split(/(\[[^\]]+\]\([^)]+\))/)
    .filter(Boolean)
    .map((part) => {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      return link ? { text: link[1], href: link[2] } : { text: part };
    });
}
