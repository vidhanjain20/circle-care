import { describe, expect, it } from "vitest";
import { rank, circleGaps } from "../lib/match";
import { daysSinceContact } from "../lib/checkin";
import { nextWave, respond, waveExpired } from "../lib/cascade";
import { seedState } from "../lib/seed";
import type { HelpRequest } from "../lib/types";

const now = Date.UTC(2026, 11, 5, 12);
const people = () => seedState(now).people;
const request = (): HelpRequest => ({ id: "milk", originalText: "milk", kind: "errand", title: "Milk", message: "Milk", createdAt: now, status: "matching", candidates: rank(people(), "errand", now), invites: [] });

describe("legacy contracts", () => {
  it("keeps the original milk scores and excludes distant family", () => {
    const result = rank(people(), "errand", now);
    expect(result.filter(p => p.eligible).map(p => [p.personId, p.score])).toEqual([["nikki", 89.5], ["sam", 75], ["lee", 52.5]]);
    expect(result.find(p => p.personId === "priya")?.reasons.join(" ")).toMatch(/far/i);
  });
  it("ranks distant family first for a call", () => {
    expect(rank(people(), "call", now)[0]).toMatchObject({ personId: "priya", eligible: true, score: 100 });
  });
  it("excludes unchecked community visitors", () => {
    expect(rank(people(), "visit", now).filter(p => p.eligible).map(p => p.personId)).toEqual(["nikki", "sam"]);
    expect(circleGaps(people()).join(" ")).toContain("2 people can visit");
  });
  it("does not treat ordinary neighbour status as professional capability", () => {
    expect(rank(people(), "health_support", now).filter(p => p.eligible)).toEqual([]);
  });
  it("honours exact distance boundaries and rejects invalid distances", () => {
    const p = people()[1];
    expect(rank([{ ...p, km: 5 }], "errand", now)[0].eligible).toBe(true);
    for (const km of [5.001, -1, NaN]) expect(rank([{ ...p, km }], "errand", now)[0].eligible).toBe(false);
  });
  it("gives future invitation dates no fairness bonus", () => {
    expect(rank([{ ...people()[1], lastAskedAt: now + 1 }], "errand", now)[0].score).toBe(74.5);
  });
  it("reports unknown contact as NaN and ignores invalid future contact", () => {
    expect(Number.isNaN(daysSinceContact([], now))).toBe(true);
    expect(Number.isNaN(daysSinceContact([{ ...people()[0], lastContactAt: now + 1 }], now))).toBe(true);
    expect(daysSinceContact(people(), now)).toBe(6);
  });
  it("asks at most three eligible people without repeating invitations", () => {
    const r = request();
    expect(nextWave(r, now)).toEqual(["nikki", "sam", "lee"]);
    r.invites = nextWave(r, now).map(personId => ({ personId, wave: 1, message: "Help?", status: "declined" }));
    expect(nextWave(r, now)).toEqual([]);
    expect(waveExpired(r, now, 60_000)).toBe(true);
  });
  it("rejects second acceptance while allowing earlier waves to answer", () => {
    const r = request();
    r.invites = [{ personId: "nikki", wave: 1, message: "Help?", status: "asked" }, { personId: "sam", wave: 2, message: "Help?", status: "asked" }];
    const first = respond(r, "nikki", "yes", now);
    expect(first.ok).toBe(true);
    expect(first.request.status).toBe("accepted");
    expect(respond(first.request, "sam", "yes", now).ok).toBe(false);
    expect(r.status).toBe("matching");
  });
  it("starts the next wave when all three decline", () => {
    const r = request();
    r.candidates.push({ personId: "fourth", eligible: true, score: 1, reasons: [] });
    r.invites = ["nikki", "sam", "lee"].map(personId => ({ personId, wave: 1, message: "Help?", status: "declined" }));
    expect(nextWave(r, now)).toEqual(["fourth"]);
  });
  it("does not invite after legacy assignment", () => {
    expect(nextWave({ ...request(), status: "accepted" }, now)).toEqual([]);
  });
  it("keeps ranking and contact calculations pure", () => {
    const input = people(); const before = structuredClone(input);
    rank(input, "visit", now); circleGaps(input); daysSinceContact(input, now);
    expect(input).toEqual(before);
    expect(rank([], "call", now)).toEqual([]);
  });
});
