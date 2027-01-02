import { Marked } from "marked";

export type Heading = { id: string; text: string; level: number };

function slugifyHeading(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Renders a post and collects its h2/h3 headings on the way through, so the
// table of contents and the heading ids it links to always match.
export function renderPost(markdown: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const seen = new Map<string, number>();

  const html = new Marked({
    renderer: {
      heading({ tokens, depth, text: raw }) {
        const text = raw.replace(/[*_`]/g, "").trim();
        if (depth < 2 || depth > 3 || !text) return false;

        const base = slugifyHeading(text);
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        const id = count > 0 ? `${base}-${count}` : base;
        headings.push({ id, text, level: depth });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
    },
  }).parse(markdown, { async: false });

  return { html, headings };
}
