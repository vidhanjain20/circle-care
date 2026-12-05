import type { Person } from "./types";

/** NaN means unknown. Check Number.isFinite before display or JSON projection. */
export function daysSinceContact(people: Person[], now: number): number {
  const timestamps = people.flatMap(p => p.lastContactAt !== undefined && Number.isFinite(p.lastContactAt) && p.lastContactAt <= now && p.lastContactAt >= 0 ? [p.lastContactAt] : []);
  return timestamps.length ? (now - Math.max(...timestamps)) / 86_400_000 : Number.NaN;
}
