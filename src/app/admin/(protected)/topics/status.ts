// Not in actions.ts: a "use server" file can only export async functions.
export const TOPIC_STATUSES = ["open", "writing", "published", "closed"] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number];
