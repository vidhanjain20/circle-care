import type { Candidate, Kind, Person } from "./types";

const LIMITS = { 1: 25, 2: 5, 3: 2 };

export function rank(people: Person[], kind: Kind, now: number): Candidate[] {
  return people.map((p): Candidate => {
    const reasons: string[] = [];
    const maxKm = kind === "health_support" && p.tier === 3 ? 5 : LIMITS[p.tier];
    if (!p.available) reasons.push("Not available today");
    if (kind !== "call") {
      if (!Number.isFinite(p.km) || p.km < 0) reasons.push("Distance needs clarification");
      else if (p.km > maxKm) reasons.push(`Too far for this task (limit ${maxKm} km)`);
    }
    if (kind === "visit" && p.tier === 3 && !p.dbsChecked) reasons.push("Not checked for home visits");
    if (kind === "health_support" && p.tier !== 1 && !p.verifiedProfessional) reasons.push("Self-device support requires family or a verified professional");
    if (reasons.length) return { personId: p.id, eligible: false, score: 0, reasons };
    const elapsed = p.lastAskedAt === undefined ? 72 : Number.isFinite(p.lastAskedAt) ? Math.max(0, (now - p.lastAskedAt) / 3_600_000) : 0;
    const fairness = 15 * Math.min(elapsed, 72) / 72;
    const proximity = kind === "call" ? 25 : 25 * (1 - p.km / maxKm);
    const trust = { 1: 40, 2: 30, 3: 15 }[p.tier];
    return { personId: p.id, eligible: true, score: trust + proximity + 20 + fairness,
      reasons: [`Tier ${p.tier} trust: ${trust}`, kind === "call" ? "Remote call; no distance limit" : `Within ${maxKm} km: ${proximity.toFixed(1)} proximity points`, "Available today", elapsed >= 72 ? "Not asked recently: full rotation contribution" : "Asked recently: reduced rotation contribution"] };
  }).sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || a.personId.localeCompare(b.personId));
}

export function circleGaps(people: Person[]): string[] {
  const count = rank(people, "visit", 0).filter(p => p.eligible).length;
  return count < 3 ? [`Only ${count} ${count === 1 ? "person" : "people"} can visit Gerald today. Invite ${3 - count} more.`] : [];
}
