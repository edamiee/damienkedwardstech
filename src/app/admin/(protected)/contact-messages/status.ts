// Not in actions.ts: a "use server" file can only export async functions.
export const CONTACT_MESSAGE_STATUSES = ["new", "triage", "replied", "archived"] as const;
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number];
