// Presentation only: plain words for the screens, built from the matching result and the profile.
// The rules themselves live in match.ts, checkin.ts and cascade.ts.
import { daysSinceContact } from "./checkin";
import type { Candidate, Kind, Person } from "./types";

export const QUIET_DAYS = 5;

/** Whole days since the latest contact, or null when there is no record. */
export function wholeDays(people: Person[], now: number): number | null {
  // A phone clock slightly behind the laptop must not turn "just now" into "no record".
  const latest = Math.max(0, ...people.map((p) => p.lastContactAt ?? 0).filter(Number.isFinite));
  const days = daysSinceContact(people, Math.max(now, latest));
  return Number.isFinite(days) ? Math.floor(days + 1 / 1440) : null; // one minute of grace
}

export function plainReasons(candidate: Candidate, person: Person, kind: Kind): string[] {
  if (!candidate.eligible) {
    return candidate.reasons.map((reason) =>
      reason.startsWith("Too far") ? `Too far: ${person.km} km`
      : reason.startsWith("Self-device") ? "Needs family or a professional"
      : reason === "Distance needs clarification" ? "Distance not known"
      : reason);
  }
  const askedRecently = candidate.reasons.some((r) => r.startsWith("Asked recently"));
  return [
    person.relationship.charAt(0).toUpperCase() + person.relationship.slice(1),
    kind === "call" ? "can phone from anywhere" : `${person.km} km away`,
    "free now",
    askedRecently ? "asked recently" : "not asked lately",
  ];
}

export function plainGap(gap: string): string {
  return gap.replace("Invite 1 more.", "Invite one more.");
}
