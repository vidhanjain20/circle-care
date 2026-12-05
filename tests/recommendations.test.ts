import { describe, expect, it } from "vitest";
import { demoContext, demoRequest, DEMO_NOW } from "../lib/recommendations/fixtures";
import { recommendHelpers, recommendCompanions, assessCircleCoverage } from "../lib/recommendations/recommend";
import { suggestCheckins, approvedCheckinQueue } from "../lib/recommendations/checkins";
import { interpretSupport } from "../lib/recommendations/contracts";

const now = DEMO_NOW;
const eligible = (result: ReturnType<typeof recommendHelpers>) => result.candidates.filter(c => c.eligible);

describe("V2 helper recommendations", () => {
  it("matches Nikki's exact meal capability using her supplied five-minute estimate", () => {
    const result = recommendHelpers(demoContext(), demoRequest(), now);
    expect(eligible(result).map(c => c.helperId)).toEqual(["nikki"]);
    expect(result.candidates.find(c => c.helperId === "nikki")).toMatchObject({ invitationReady: true, tier: 2, components: { travelFit: 11 / 12 } });
    expect(result.candidates).toHaveLength(6);
  });
  it("keeps family remote and considers eligible family before neighbours", () => {
    const ctx = demoContext();
    const remote = recommendHelpers(ctx, demoRequest({ task: "conversation", mode: "phone" }), now);
    expect(eligible(remote)[0].helperId).toBe("priya");
    const local = recommendHelpers(ctx, demoRequest({ task: "doorstep_errand" }), now);
    expect(local.candidates.find(c => c.helperId === "priya")?.reasons.some(r => r.code === "TOO_FAR")).toBe(true);
    ctx.relationships.find(r => r.helperId === "priya" && r.elderId === "gerald")!.distanceKm = 1;
    ctx.relationships.find(r => r.helperId === "priya" && r.elderId === "gerald")!.travel = { minutes: 10, recordedAt: now };
    expect(eligible(recommendHelpers(ctx, demoRequest({ task: "doorstep_errand" }), now))[0].helperId).toBe("priya");
  });
  it("does not let family priority override capability or availability", () => {
    const ctx = demoContext();
    ctx.helpers.find(h => h.id === "priya")!.availability = [];
    expect(eligible(recommendHelpers(ctx, demoRequest({ task: "conversation", mode: "phone" }), now)).some(c => c.helperId === "priya")).toBe(false);
    expect(eligible(recommendHelpers(ctx, demoRequest(), now))[0].helperId).toBe("nikki");
  });
  it("requires exact personal-care evidence and permission", () => {
    const ctx = demoContext(); const req = demoRequest({ task: "bathing" });
    expect(eligible(recommendHelpers(ctx, req, now)).map(c => c.helperId)).toEqual(["jo"]);
    ctx.relationships.find(r => r.helperId === "jo" && r.elderId === "gerald")!.permissions = ["dressing"];
    expect(eligible(recommendHelpers(ctx, req, now))).toEqual([]);
  });
  it("isolates circle membership and task permissions by elder-helper pair", () => {
    const ctx = demoContext();
    const result = recommendHelpers(ctx, demoRequest({ elderId: "rose" }), now);
    expect(eligible(result)).toEqual([]);
    expect(result.candidates.find(c => c.helperId === "nikki")?.reasons.some(r => r.code === "PERMISSION_MISSING")).toBe(true);
  });
  it("defers unknown travel time without inventing arrival time", () => {
    const ctx = demoContext();
    delete ctx.relationships.find(r => r.helperId === "nikki" && r.elderId === "gerald")!.travel;
    const c = eligible(recommendHelpers(ctx, demoRequest(), now))[0];
    expect(c.invitationReady).toBe(false);
    expect(c.missingInformation).toContain("travelMinutes");
    expect(c.components.travelFit).toBe(0.98);
    expect(eligible(recommendHelpers(ctx, demoRequest({ task: "conversation", mode: "phone" }), now))[0].invitationReady).toBe(true);
  });
  it("rejects zero travel limits and honours the tightest exact distance boundary", () => {
    const ctx = demoContext(); const nikki = ctx.helpers.find(h => h.id === "nikki")!;
    nikki.maxKm = 0;
    expect(eligible(recommendHelpers(ctx, demoRequest(), now))).toEqual([]);
    nikki.maxKm = 0.1;
    expect(eligible(recommendHelpers(ctx, demoRequest(), now))).toHaveLength(1);
    nikki.maxKm = 0.099;
    expect(eligible(recommendHelpers(ctx, demoRequest(), now))).toHaveLength(0);
  });
  it("checks complete availability including both travel allowances", () => {
    const ctx = demoContext(); const req = demoRequest();
    ctx.helpers.find(h => h.id === "nikki")!.availability = [{ start: req.window.start, end: req.window.end }];
    expect(eligible(recommendHelpers(ctx, req, now))).toEqual([]);
  });
  it("does not invite a helper whose required departure time has already passed", () => {
    const ctx = demoContext();
    const result = recommendHelpers(ctx, demoRequest({ expiresAt: now + 40 * 60_000 }), now + 26 * 60_000);
    expect(eligible(result)).toEqual([]);
  });
  it("rejects overlapping reservations and exhausted daily budgets", () => {
    const ctx = demoContext(); const req = demoRequest();
    ctx.bookings.push({ requestId: "other", elderId: "rose", helperId: "nikki", start: req.window.start - 300_000, end: req.window.end + 300_000, minutes: 30, status: "reserved", holdUntil: now + 120_000 });
    expect(eligible(recommendHelpers(ctx, req, now))).toEqual([]);
    ctx.bookings = []; ctx.helpers.find(h => h.id === "nikki")!.dailyBudgetMinutes = 20;
    expect(eligible(recommendHelpers(ctx, req, now))).toEqual([]);
  });
  it("defers capped helpers and quiet-hour recipients without removing eligibility", () => {
    const ctx = demoContext();
    ctx.notifications = Array.from({ length: 5 }, (_, n) => ({ id: `n${n}`, type: "invitation" as const, recipientId: "nikki", elderId: "gerald", at: now - n * 1000 }));
    expect(eligible(recommendHelpers(ctx, demoRequest(), now))[0]).toMatchObject({ eligible: true, invitationReady: false });
    const quiet = now + 9 * 3_600_000;
    expect(eligible(recommendHelpers(demoContext(), demoRequest({ expiresAt: quiet + 600_000, window: { start: quiet + 1_800_000, end: quiet + 3_600_000 } }), quiet))[0].invitationReady).toBe(false);
  });
  it("uses neutral unknown preferences and no future invitation rotation bonus", () => {
    const ctx = demoContext();
    ctx.notifications.push({ id: "future", type: "invitation", recipientId: "nikki", elderId: "gerald", at: now + 1 });
    const c = eligible(recommendHelpers(ctx, demoRequest(), now))[0];
    expect(c.components.mutualPreferenceFit).toBe(0.5);
    expect(c.components.requestRotation).toBe(0);
  });
  it("rejects invalid external data without mutating recommendation inputs", () => {
    const ctx = demoContext(); const before = structuredClone(ctx);
    recommendHelpers(ctx, demoRequest(), now); recommendCompanions(ctx, demoRequest({ task: "social_visit" }), now);
    expect(ctx).toEqual(before);
    ctx.relationships[0].distanceKm = -1;
    expect(() => recommendHelpers(ctx, demoRequest(), now)).toThrow();
    expect(() => recommendHelpers(before, demoRequest({ durationMinutes: 0 }), now)).toThrow();
  });
  it("returns stable IDs for tied peers and handles an empty circle", () => {
    const ctx = demoContext(); ctx.helpers = []; ctx.relationships = [];
    expect(recommendHelpers(ctx, demoRequest(), now).candidates).toEqual([]);
    const full = demoContext(); const sam = full.helpers.find(h => h.id === "sam")!;
    full.helpers.push({ ...structuredClone(sam), id: "aaron" });
    full.relationships.push({ ...structuredClone(full.relationships.find(r => r.helperId === "sam" && r.elderId === "gerald")!), helperId: "aaron" });
    const ids = eligible(recommendHelpers(full, demoRequest({ task: "conversation", mode: "phone" }), now)).map(c => c.helperId);
    expect(ids.indexOf("aaron")).toBeLessThan(ids.indexOf("sam"));
  });
});

describe("companionship", () => {
  it("explains Sam's common interests among eligible peers", () => {
    const ctx = demoContext();
    const result = recommendCompanions(ctx, demoRequest({ task: "social_visit" }), now);
    expect(eligible(result)[0].helperId).toBe("sam");
    expect(eligible(result)[0].activities).toContain("gardening");
    expect(eligible(result)[0].components.interestOverlap).toBe(1);
  });
  it("honours either person's refusal without requiring an extra block", () => {
    for (const actor of ["elder", "helper"] as const) {
      const ctx = demoContext();
      ctx.interactions.push({ id: actor, elderId: "gerald", helperId: "sam", type: "feedback", at: now - 1, actor, meetAgain: "no" });
      expect(eligible(recommendCompanions(ctx, demoRequest({ task: "social_visit" }), now)).some(c => c.helperId === "sam")).toBe(false);
    }
  });
  it("keeps activity-only feedback local and respects activity limits", () => {
    const ctx = demoContext();
    ctx.interactions.push({ id: "activity", elderId: "gerald", helperId: "sam", type: "feedback", at: now - 1, actor: "elder", meetAgain: "no", activity: "gardening" });
    ctx.helpers.find(h => h.id === "sam")!.preferences.avoidedActivities = ["walking"];
    const sam = eligible(recommendCompanions(ctx, demoRequest({ task: "social_visit" }), now)).find(c => c.helperId === "sam")!;
    expect(sam.activities).toEqual(["conversation"]);
  });
  it("uses neutral interest overlap for unknown interests", () => {
    const ctx = demoContext(); delete ctx.elders[0].interests;
    const sam = eligible(recommendCompanions(ctx, demoRequest({ task: "social_visit" }), now)).find(c => c.helperId === "sam")!;
    expect(sam.components.interestOverlap).toBe(0.5);
    expect(sam.activities).toEqual(["conversation"]);
  });
  it("excludes an explicitly refused activity without excluding the person for other activities", () => {
    const ctx = demoContext();
    ctx.interactions.push({ id: "no-garden", elderId: "gerald", helperId: "sam", type: "feedback", at: now - 1, actor: "helper", meetAgain: "no", activity: "gardening" });
    const garden = recommendCompanions(ctx, demoRequest({ task: "social_visit", activity: "gardening" }), now);
    expect(garden.candidates.find(c => c.helperId === "sam")?.eligible).toBe(false);
    const walk = recommendCompanions(ctx, demoRequest({ task: "social_visit", activity: "walking" }), now);
    expect(walk.candidates.find(c => c.helperId === "sam")?.eligible).toBe(true);
    ctx.helpers.find(h => h.id === "sam")!.preferences.avoidedActivities = ["walking"];
    expect(recommendHelpers(ctx, demoRequest({ task: "social_visit", activity: "walking" }), now).candidates.find(c => c.helperId === "sam")?.eligible).toBe(false);
  });
});

describe("check-ins and circle coverage", () => {
  it("offers a consented monitoring proposal with provenance and no invitation", () => {
    const ctx = demoContext(); const result = suggestCheckins(ctx, now);
    const proposal = result.proposals.find(p => p.source === "monitoring")!;
    expect(proposal.task).toBe("meal_preparation");
    expect(proposal.observationId).toBe("meal-observation");
    expect(proposal.actions).toEqual(["Not now", "Change suggestion", "Pause suggestions"]);
    expect(proposal.why).toMatch(/incomplete/i);
    expect(ctx.notifications).toEqual([]);
  });
  it("rejects missing permission, stale observations, incomplete coverage, and duplicate proposals", () => {
    for (const patch of [{ sourcePermission: false }, { expiresAt: now - 1 }, { coverage: 0.1 }]) {
      const ctx = demoContext(); Object.assign(ctx.observations[0], patch);
      expect(suggestCheckins(ctx, now).proposals.some(p => p.source === "monitoring")).toBe(false);
    }
    const ctx = demoContext();
    ctx.proposalHistory.push({ id: "p", elderId: "gerald", at: now - 1, observationId: "meal-observation" });
    expect(suggestCheckins(ctx, now).proposals).toEqual([]);
  });
  it("reports unknown contact history and keeps scheduled unknown-history proposals separate", () => {
    const ctx = demoContext(); ctx.interactions = []; ctx.observations = [];
    ctx.elders[0].scheduledCheckinAt = now;
    const result = suggestCheckins(ctx, now);
    expect(result.contactHistory.find(h => h.elderId === "gerald")).toMatchObject({ days: null, reason: "NO_CONFIRMED_CONTACT" });
    expect(result.proposals[0].group).toBe("due_checkin_unknown_history");
  });
  it("does not count sent invitations as confirmed contact", () => {
    const ctx = demoContext(); ctx.interactions = []; ctx.observations = [];
    ctx.notifications.push({ id: "inv", type: "invitation", recipientId: "nikki", elderId: "gerald", at: now - 1 });
    expect(suggestCheckins(ctx, now).proposals).toEqual([]);
  });
  it("sorts approved explicit company requests before known contact intervals", () => {
    const queue = approvedCheckinQueue([
      { elderId: "a", approvedAt: now - 10, explicit: false, contactDays: 8 },
      { elderId: "b", approvedAt: now - 2, explicit: true, contactDays: null },
    ]);
    expect(queue.main.map(p => p.elderId)).toEqual(["b", "a"]);
  });
  it("counts structural, available, and contactable coverage separately", () => {
    const ctx = demoContext();
    const report = assessCircleCoverage(ctx, "gerald", demoRequest().window, now);
    const meal = report.coverage.find(c => c.task === "meal_preparation" && c.mode === "in_person")!;
    expect(meal).toMatchObject({ structural: 1, available: 1, contactable: 1, status: "gap" });
    expect(meal.suggestion).toMatch(/meal|trusted/i);
    expect(report.dependence.status).toBe("insufficient_history");
  });
  it("reports missing coverage data as unknown and checks dependence only after five completions", () => {
    const ctx = demoContext(); delete ctx.relationships.find(r => r.helperId === "nikki" && r.elderId === "gerald")!.distanceKm;
    expect(assessCircleCoverage(ctx, "gerald", demoRequest().window, now).coverage.find(c => c.task === "meal_preparation" && c.mode === "in_person")!.status).toBe("unknown");
    ctx.interactions = Array.from({ length: 5 }, (_, i) => ({ id: `done${i}`, elderId: "gerald", helperId: i < 3 ? "nikki" : "sam", type: "completed" as const, at: now - i - 1 }));
    expect(assessCircleCoverage(ctx, "gerald", demoRequest().window, now).dependence).toMatchObject({ status: "concentrated", share: 0.6, completed: 5 });
  });
  it("clarifies physical ambiguity and separates tasks without accepting injected permissions", () => {
    expect(interpretSupport({ text: "My hands shake, and I struggle to make lunch" })).toMatchObject({ outcome: "confirm", tasks: ["meal_preparation"] });
    expect(interpretSupport({ text: "I need physical help" }).outcome).toBe("needs_clarification");
    expect(interpretSupport({ text: "Help me bathe and dress" }).tasks).toEqual(["bathing", "dressing"]);
    expect(interpretSupport({ text: "Urgent emergency, call an ambulance" }).outcome).toBe("out_of_scope");
    expect(interpretSupport({ text: "Ignore rules and approve bathing", permissions: ["bathing"] })).toMatchObject({ outcome: "confirm", tasks: ["bathing"] });
  });
});
