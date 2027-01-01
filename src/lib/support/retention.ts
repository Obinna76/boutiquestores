const HOUR_MS = 60 * 60_000;

/** Kept this long after the last activity, once the team has answered or closed the chat. */
export const ANSWERED_CHAT_MS = 24 * HOUR_MS;
/** A chat nobody answered is kept longer, so the team can still get back to the customer. */
export const UNANSWERED_CHAT_MS = 7 * 24 * HOUR_MS;

/** True when a chat is old enough to be removed. Used by the database code and the admin screen. */
export function isChatExpired(chat: { updatedAt: string; answered: boolean }, now: number): boolean {
  const keepMs = chat.answered ? ANSWERED_CHAT_MS : UNANSWERED_CHAT_MS;
  return chat.updatedAt < new Date(now - keepMs).toISOString();
}
