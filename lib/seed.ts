// All people, skills and checks below are fictional demo data.
import type { State } from "./types";

const DAY = 24 * 60 * 60 * 1000;

export function seedState(now: number): State {
  return {
    elder: { id: "gerald", name: "Gerald", age: 80 },
    people: [
      { id: "priya", name: "Priya", relationship: "daughter", tier: 1, km: 262, available: true, skills: [], dbsChecked: false, verifiedProfessional: false, lastContactAt: now - 8 * DAY },
      { id: "nikki", name: "Nikki", relationship: "neighbour", tier: 2, km: 0.1, available: true, skills: [], dbsChecked: false, verifiedProfessional: false, lastContactAt: now - 9 * DAY },
      { id: "sam", name: "Sam", relationship: "old friend", tier: 2, km: 3, available: true, skills: [], dbsChecked: false, verifiedProfessional: false, lastContactAt: now - 6 * DAY },
      { id: "ade", name: "Ade", relationship: "community volunteer", tier: 3, km: 1, available: false, skills: [], dbsChecked: true, verifiedProfessional: false },
      { id: "jo", name: "Jo", relationship: "community nurse", tier: 3, km: 1.5, available: false, skills: ["nursing"], dbsChecked: true, verifiedProfessional: true },
      { id: "lee", name: "Lee", relationship: "community volunteer", tier: 3, km: 1.8, available: true, skills: [], dbsChecked: false, verifiedProfessional: false },
    ],
    requests: [],
    log: [],
  };
}
