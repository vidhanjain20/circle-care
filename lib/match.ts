// STUB. Owner: Maron. Replace with the rules in PRD.md section 4.
import type { Candidate, Kind, Person } from "./types";

export function rank(people: Person[], kind: Kind, now: number): Candidate[] {
  void kind; void now;
  return people.map((p) => ({
    personId: p.id,
    eligible: p.available,
    score: 0,
    reasons: [p.available ? "Stub: matching rules not built yet" : "Not available today"],
  }));
}

export function circleGaps(people: Person[]): string[] {
  void people;
  return [];
}
