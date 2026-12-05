import { describe, expect, it } from "vitest";
import { nextWave, respond, waveExpired } from "./cascade";
import { daysSinceContact } from "./checkin";
import { circleGaps, rank } from "./match";
import { seedState } from "./seed";
import type { HelpRequest, Kind } from "./types";

const NOW = Date.UTC(2026, 11, 5, 12);
const people = () => seedState(NOW).people;
const eligible = (kind: Kind) => rank(people(), kind, NOW).filter((c) => c.eligible);
const request = (kind: Kind): HelpRequest => ({
  id: "r", kind, title: "t", message: "m", originalText: "m", createdAt: NOW, status: "matching",
  candidates: rank(people(), kind, NOW), invites: [],
});
const asked = (r: HelpRequest, ids: string[]): HelpRequest => ({ ...r, invites: ids.map((personId) => ({ personId, wave: 1, message: "", status: "asked" })) });

describe("rank", () => {
  it("excludes distant family from errands but includes them for calls", () => {
    expect(eligible("errand").map((c) => c.personId)).not.toContain("priya");
    expect(eligible("call")[0]).toMatchObject({ personId: "priya", score: 100 });
  });
  it("excludes an unchecked community volunteer from visits", () => {
    expect(eligible("visit").map((c) => c.personId)).toEqual(["nikki", "sam"]);
  });
  it("gives the expected milk scores", () => {
    expect(eligible("errand").map((c) => [c.personId, c.score])).toEqual([["nikki", 89.5], ["sam", 75], ["lee", 52.5]]);
  });
  it("limits health support to family and verified professionals", () => {
    expect(eligible("health_support")).toEqual([]);
  });
  it("explains everyone", () => {
    expect(rank(people(), "errand", NOW).every((c) => c.reasons.length > 0)).toBe(true);
  });
  it("scores someone asked just now lower", () => {
    const list = people().map((p) => (p.id === "nikki" ? { ...p, lastAskedAt: NOW } : p));
    expect(rank(list, "errand", NOW).find((c) => c.personId === "nikki")!.score).toBe(74.5);
  });
});

describe("cascade", () => {
  it("rejects a second accept", () => {
    const first = respond(asked(request("errand"), ["nikki", "sam"]), "nikki", "yes", NOW);
    expect(first.ok).toBe(true);
    expect(respond(first.request, "sam", "yes", NOW).ok).toBe(false);
  });
  it("starts a new wave once the first three have declined", () => {
    let r = asked(request("call"), nextWave(request("call"), NOW));
    for (const i of r.invites) r = respond(r, i.personId, "no", NOW).request;
    const second = nextWave(r, NOW);
    expect(second.length).toBeGreaterThan(0);
    expect(second.some((id) => r.invites.some((i) => i.personId === id))).toBe(false);
  });
  it("widens after the timeout", () => {
    const r = asked(request("errand"), ["nikki"]);
    expect(waveExpired(r, NOW + 59_000, 60_000)).toBe(false);
    expect(waveExpired(r, NOW + 60_000, 60_000)).toBe(true);
  });
});

describe("quiet circle", () => {
  it("counts days since contact", () => {
    expect(daysSinceContact(people().filter((p) => p.id === "sam"), NOW)).toBe(6);
    expect(daysSinceContact([], NOW)).toBeNaN();
  });
  it("reports the visiting gap", () => {
    expect(circleGaps(people())).toEqual(["Only 2 people can visit Gerald today. Invite 1 more."]);
  });
});
