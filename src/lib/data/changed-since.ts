/**
 * Screens that stay open load their records once, then ask only for those changed since the last check.
 * Every write to an order, product or support chat must set `updatedAt`, or open screens will miss it.
 */

/** Each check looks back a little further than the last one, so a save that was still finishing is not missed. */
const OVERLAP_MS = 2 * 60_000;

/** The time to ask from on the next check. */
export function nextSince(now: number = Date.now()): string {
  return new Date(now - OVERLAP_MS).toISOString();
}

/**
 * The newest change in a list, moved back by the overlap. An empty list asks for everything.
 * Never later than `syncedAt`: a record saved by a computer with a fast clock may carry a time still to come.
 */
export function sinceNewest(records: readonly { updatedAt?: string }[], syncedAt: number): string {
  let newest = "";
  for (const { updatedAt } of records) if (updatedAt && updatedAt > newest) newest = updatedAt;
  const time = Date.parse(newest);
  return Number.isNaN(time) ? "" : nextSince(Math.min(time, syncedAt));
}

/** Reads `?since=`. Anything that is not a recent, exact time means "load everything". */
export function parseSince(value: string | null, now: number = Date.now()): string | undefined {
  if (!value) return undefined;
  const time = Date.parse(value);
  if (Number.isNaN(time) || time > now || now - time > 24 * 60 * 60_000) return undefined;
  return new Date(time).toISOString();
}

/** Puts changed items over the old ones, keeping their place. New ones go at the end. */
export function mergeById<T extends { id: string }>(previous: readonly T[], changed: readonly T[]): T[] {
  if (changed.length === 0) return previous as T[];
  const byId = new Map(previous.map((item) => [item.id, item]));
  for (const item of changed) byId.set(item.id, item);
  return [...byId.values()];
}
