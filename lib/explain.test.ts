import { describe, expect, it } from "vitest";
import { plainGap, plainReasons, scoreParts, wholeDays } from "./explain";
import { circleGaps, rank } from "./match";
import { seedState } from "./seed";
import type { Kind } from "./types";

const NOW = Date.UTC(2026, 11, 5, 12);
const people = () => seedState(NOW).people;
const why = (id: string, kind: Kind) => plainReasons(rank(people(), kind, NOW).find((c) => c.personId === id)!, people().find((p) => p.id === id)!, kind);

describe("plain reasons", () => {
  it("says why someone was chosen", () => {
    expect(why("nikki", "errand")).toEqual(["Neighbour", "0.1 km away", "free now", "not asked lately"]);
    expect(why("priya", "call")).toContain("can phone from anywhere");
  });
  it("says why someone was ruled out", () => {
    expect(why("priya", "errand")).toEqual(["Too far: 262 km"]);
    expect(why("lee", "visit")).toEqual(["Not checked for home visits"]);
    expect(why("nikki", "health_support")).toEqual(["Needs family or a professional"]);
  });
  it("never shows scoring jargon", () => {
    for (const kind of ["errand", "call", "visit", "health_support"] as const)
      for (const p of people()) expect(why(p.id, kind).join(" ")).not.toMatch(/Tier|points|limit|rotation/);
  });
});

describe("quiet circle wording", () => {
  const sam = () => people().filter((p) => p.id === "sam");
  it("counts whole days, even moments later or just before", () => {
    expect(wholeDays(sam(), NOW + 3_000)).toBe(6);
    expect(wholeDays(sam(), NOW - 3_000)).toBe(6);
  });
  it("treats a contact stamped slightly ahead as today", () => {
    expect(wholeDays([{ ...sam()[0], lastContactAt: NOW + 5_000 }], NOW)).toBe(0);
  });
  it("reports no record instead of a number", () => {
    expect(wholeDays([{ ...sam()[0], lastContactAt: undefined }], NOW)).toBeNull();
    expect(wholeDays([], NOW)).toBeNull();
  });
  it("matches the wording in the demo script", () => {
    expect(circleGaps(people()).map(plainGap)).toEqual(["Only 2 people can visit Gerald today. Invite one more."]);
  });
});

describe("score parts", () => {
  it("adds up to the real score for everyone eligible", () => {
    for (const kind of ["errand", "call", "visit"] as const)
      for (const c of rank(people(), kind, NOW).filter((x) => x.eligible)) {
        const sum = scoreParts(c, people().find((p) => p.id === c.personId)!, kind).reduce((n, p) => n + p.value, 0);
        expect(sum).toBeCloseTo(c.score, 0);
      }
  });
});
