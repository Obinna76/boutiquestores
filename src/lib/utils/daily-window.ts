const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How far back a daily job looks. Older orders were handled on earlier days, so reading them all again every
 * day wastes database reads. On the first of each month everything is checked, in case something was missed.
 */
export function lookBackFrom(now: Date, days: number): string {
  return now.getUTCDate() === 1 ? "" : new Date(now.getTime() - days * DAY_MS).toISOString();
}
