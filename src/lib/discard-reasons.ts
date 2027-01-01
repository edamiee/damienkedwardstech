// Kept out of research-findings.ts, which is server-only — the review
// buttons at /admin/research-findings need this list in the browser.
export const DISCARD_REASONS = [
  "already_covered",
  "too_marketing",
  "too_niche",
  "wrong_category",
  "not_interesting",
] as const;
export type DiscardReason = (typeof DISCARD_REASONS)[number];

export const DISCARD_REASON_LABELS: Record<DiscardReason, string> = {
  already_covered: "Already covered",
  too_marketing: "Too marketing",
  too_niche: "Too niche",
  wrong_category: "Wrong category",
  not_interesting: "Not interesting",
};
