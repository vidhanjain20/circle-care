// BACKUP implementation, written while Maron's version was pending.
import type { Person } from "./types";

const DAY = 24 * 60 * 60 * 1000;
export const QUIET_DAYS = 5;

/** Whole days since the most recent contact among the people given; 0 if there is no record. */
export function daysSinceContact(people: Person[], now: number): number {
  const times = people.flatMap((p) => (p.lastContactAt === undefined ? [] : [p.lastContactAt]));
  if (times.length === 0) return 0;
  return Math.max(0, Math.floor((now - Math.max(...times)) / DAY));
}
