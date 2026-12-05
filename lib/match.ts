// BACKUP implementation of PRD.md section 4, written while Maron's version was pending.
// Maron: replace freely. Deterministic rules only, no AI.
import type { Candidate, Kind, Person, Tier } from "./types";

const TRUST: Record<Tier, number> = { 1: 40, 2: 30, 3: 15 };
// Maximum distance in km for tiers 1, 2 and 3. Calls have no limit.
const MAX_KM: Record<Exclude<Kind, "call">, Record<Tier, number>> = {
  errand: { 1: 25, 2: 5, 3: 2 },
  visit: { 1: 25, 2: 5, 3: 2 },
  health_support: { 1: 25, 2: 5, 3: 5 },
};
const HOUR = 60 * 60 * 1000;

function blocker(p: Person, kind: Kind): string | null {
  if (kind === "visit" && p.tier === 3 && !p.dbsChecked) return "Not checked for home visits";
  if (kind === "health_support" && p.tier !== 1 && !p.verifiedProfessional) return "Needs family or a professional";
  if (kind !== "call" && p.km > MAX_KM[kind][p.tier]) return `Too far: ${p.km} km`;
  if (!p.available) return "Not available today";
  return null;
}

export function rank(people: Person[], kind: Kind, now: number): Candidate[] {
  return people
    .map((p) => {
      const why = blocker(p, kind);
      if (why) return { personId: p.id, eligible: false, score: 0, reasons: [why] };
      const proximity = kind === "call" ? 25 : 25 * (1 - p.km / MAX_KM[kind][p.tier]);
      const hours = p.lastAskedAt === undefined ? 72 : Math.min(Math.max(0, now - p.lastAskedAt) / HOUR, 72);
      const score = Math.round((TRUST[p.tier] + proximity + 20 + (15 * hours) / 72) * 10) / 10;
      const near = kind === "call" ? "can phone from anywhere" : `${p.km} km away`;
      const asked = hours >= 24 ? "not asked lately" : "asked recently";
      const badge = p.verifiedProfessional ? ", verified professional (demo)" : "";
      return { personId: p.id, eligible: true, score, reasons: [`${p.relationship[0].toUpperCase()}${p.relationship.slice(1)}${badge}`, near, "free now", asked] };
    })
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score);
}

export function circleGaps(people: Person[]): string[] {
  const visitors = rank(people, "visit", Date.now()).filter((c) => c.eligible).length;
  if (visitors >= 3) return [];
  if (visitors === 0) return ["Nobody can visit Gerald today. Invite someone."];
  return [`Only ${visitors} ${visitors === 1 ? "person" : "people"} can visit Gerald today. Invite one more.`];
}
