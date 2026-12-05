import { describe, expect, it } from "vitest";
import { demoContext, demoRequest, DEMO_NOW } from "../lib/recommendations/fixtures";
import { applyMatchCommand, applySuggestionAction, createMatchStore, publicMatchState, confirmedAddress } from "../lib/recommendations/lifecycle";
import { suggestCheckins } from "../lib/recommendations/checkins";
import type { MatchCommand, MatchStore } from "../lib/recommendations/lifecycle";

const now = DEMO_NOW;
const actor = (role: "elder" | "helper" | "system", id: string) => ({ role, id, simulated: true as const });
const elder = actor("elder", "gerald"), system = actor("system", "demo"), nikki = actor("helper", "nikki");
let sequence = 0;
function command(store: MatchStore, action: MatchCommand["action"], who = elder, at = now, patch: Partial<MatchCommand> = {}) {
  const request = store.requests.meal;
  return applyMatchCommand(store, { idempotencyKey: `command-${++sequence}`, requestId: "meal", revision: request.request.revision, expectedVersion: request.version, actor: who, action, ...patch }, at);
}
function setup(task: "meal_preparation" | "doorstep_errand" | "bathing" = "meal_preparation") {
  return createMatchStore(demoContext(), [demoRequest({ task })], { gerald: "7 Fictional Lane, Demo Town" });
}
function recruit(store: MatchStore) { expect(command(store, "approve_request").ok).toBe(true); return command(store, "dispatch", system); }

describe("mutual approval and reservations", () => {
  it("does not dispatch monitoring proposals without request approval", () => {
    const store = createMatchStore(demoContext(), [demoRequest({ source: "monitoring" })]);
    expect(command(store, "dispatch", system).ok).toBe(false);
    expect(store.notificationIntents).toEqual([]);
    expect(store.requests.meal.status).toBe("awaiting_request_approval");
  });
  it("returns a reservation after helper yes and reveals no address until elder confirmation", () => {
    const store = setup(); recruit(store);
    expect(command(store, "accept", nikki)).toMatchObject({ ok: true, status: "reserved_pending_elder", reservationHelperId: "nikki" });
    expect(store.requests.meal.assignedHelperId).toBeUndefined();
    expect(confirmedAddress(store, nikki, "meal")).toBeNull();
    expect(JSON.stringify(publicMatchState(store))).not.toContain("Fictional Lane");
    expect(command(store, "confirm")).toMatchObject({ ok: true, status: "matched", assignedHelperId: "nikki" });
    expect(confirmedAddress(store, nikki, "meal")).toBe("7 Fictional Lane, Demo Town");
    expect(confirmedAddress(store, actor("helper", "sam"), "meal")).toBeNull();
  });
  it("requires both approvals for a verified personal-care fixture", () => {
    const store = setup("bathing"); recruit(store);
    expect(command(store, "accept", actor("helper", "jo")).status).toBe("reserved_pending_elder");
    expect(command(store, "confirm").status).toBe("matched");
    expect(store.requests.meal.approvals.filter(a => !a.withdrawn).map(a => a.scope)).toEqual(["request", "offer", "match"]);
  });
  it("allows only one competing acceptance with the same version", () => {
    const store = setup("doorstep_errand"); recruit(store);
    const base = { requestId: "meal", revision: 1, expectedVersion: store.requests.meal.version, action: "accept" as const };
    const first = applyMatchCommand(store, { ...base, idempotencyKey: "race-a", actor: nikki }, now);
    const second = applyMatchCommand(store, { ...base, idempotencyKey: "race-b", actor: actor("helper", "sam") }, now);
    expect([first, second].filter(r => r.ok)).toHaveLength(1);
    expect(store.context.bookings.filter(b => b.status === "reserved")).toHaveLength(1);
  });
  it("prevents one helper reserving overlapping support for different elders", () => {
    const ctx = demoContext();
    const rose = ctx.relationships.find(r => r.elderId === "rose")!;
    rose.permissions = ["meal_preparation"]; rose.homeVisitAllowed = true;
    const store = createMatchStore(ctx, [demoRequest(), demoRequest({ id: "rose-meal", elderId: "rose" })]);
    recruit(store);
    const send = (action: MatchCommand["action"], who: MatchCommand["actor"]) => applyMatchCommand(store, { requestId: "rose-meal", idempotencyKey: `rose-${action}`, action, revision: 1, expectedVersion: store.requests["rose-meal"].version, actor: who }, now);
    expect(send("approve_request", actor("elder", "rose")).ok).toBe(true);
    expect(send("dispatch", system).ok).toBe(true);
    expect(command(store, "accept", nikki).ok).toBe(true);
    expect(send("accept", nikki).ok).toBe(false);
    expect(store.context.bookings).toHaveLength(1);
  });
  it("releases a rejected helper for this request without permanently blocking the pair", () => {
    const store = setup("doorstep_errand"); recruit(store); command(store, "accept", nikki);
    expect(command(store, "reject").status).toBe("recruiting");
    expect(store.context.bookings).toHaveLength(0);
    expect(store.requests.meal.rejectedHelpers).toEqual(["nikki"]);
    expect(command(store, "accept", nikki).ok).toBe(false);
    expect(command(store, "accept", actor("helper", "sam")).ok).toBe(true);
    expect(store.requests.meal.approvals.find(a => a.scope === "request")?.withdrawn).toBe(false);
    expect(store.context.relationships.find(r => r.helperId === "nikki")?.blocked).toBe(false);
  });
  it("does not confirm an expired reservation and supports a visible extension", () => {
    const store = setup(); recruit(store); command(store, "accept", nikki);
    expect(command(store, "extend", elder, now + 60_000).ok).toBe(true);
    expect(command(store, "confirm", elder, now + 121_000).ok).toBe(true);
    const expired = setup("doorstep_errand"); recruit(expired); command(expired, "accept", nikki);
    expect(command(expired, "confirm", elder, now + 120_000).ok).toBe(false);
    command(expired, "tick", system, now + 120_000);
    expect(expired.context.bookings).toHaveLength(0);
    expect(expired.requests.meal.status).toBe("recruiting");
  });
  it("rechecks permissions at final confirmation", () => {
    const store = setup(); recruit(store); command(store, "accept", nikki);
    store.context.relationships.find(r => r.elderId === "gerald" && r.helperId === "nikki")!.permissions = [];
    expect(command(store, "confirm").ok).toBe(false);
    expect(store.requests.meal.assignedHelperId).toBeUndefined();
  });
  it("persists a changed travel buffer at final confirmation", () => {
    const store = setup(); recruit(store); command(store, "accept", nikki);
    store.context.relationships.find(r => r.elderId === "gerald" && r.helperId === "nikki")!.travel = { minutes: 30, recordedAt: now };
    expect(command(store, "confirm").ok).toBe(true);
    expect(store.context.bookings[0]).toMatchObject({ start: now, end: now + 90 * 60_000 });
  });
  it("invalidates approvals and reservations after a material revision", () => {
    const store = setup(); recruit(store); command(store, "accept", nikki);
    const result = command(store, "revise", elder, now, { replacement: demoRequest({ revision: 2, durationMinutes: 20 }) });
    expect(result.status).toBe("awaiting_request_approval");
    expect(store.context.bookings).toEqual([]);
    expect(command(store, "confirm", elder, now, { revision: 1 }).ok).toBe(false);
  });
  it("cancels delivered invitations and prevents stale acceptance or consent reuse", () => {
    const store = setup(); recruit(store); command(store, "cancel");
    expect(store.requests.meal.invites.every(i => i.status === "cancelled")).toBe(true);
    expect(command(store, "accept", nikki).ok).toBe(false);
    expect(command(store, "dispatch", system).ok).toBe(false);
  });
  it("deduplicates commands and rejects idempotency-key reuse for another action", () => {
    const store = setup(); command(store, "approve_request");
    const cmd: MatchCommand = { requestId: "meal", revision: 1, expectedVersion: store.requests.meal.version, idempotencyKey: "dispatch-once", actor: system, action: "dispatch" };
    const first = applyMatchCommand(store, cmd, now); const second = applyMatchCommand(store, cmd, now);
    expect(first.ok).toBe(true); expect(second.replayed).toBe(true);
    expect(second.notificationIntents).toEqual([]);
    expect(store.requests.meal.invites).toHaveLength(1);
    expect(applyMatchCommand(store, { ...cmd, action: "tick" }, now).code).toBe("IDEMPOTENCY_CONFLICT");
  });
  it("validates actors and ownership rather than trusting submitted IDs", () => {
    const store = setup();
    expect(command(store, "approve_request", actor("elder", "rose")).ok).toBe(false);
    expect(command(store, "approve_request", nikki).ok).toBe(false);
    expect(applyMatchCommand(store, { action: "approve_request" }, now).code).toBe("INVALID_INPUT");
  });
  it("returns not-found for unknown IDs that are object prototype property names", () => {
    const store = setup();
    for (const requestId of ["toString", "__proto__", "constructor"]) {
      expect(applyMatchCommand(store, { action: "tick", actor: system, requestId, revision: 1, expectedVersion: 0, idempotencyKey: "unknown" }, now).code).toBe("REQUEST_NOT_FOUND");
    }
  });
});

describe("cascade, notification controls, and deadlines", () => {
  it("pauses new waves while a provisional reservation exists", () => {
    const store = setup("doorstep_errand"); recruit(store); command(store, "accept", nikki);
    const count = store.requests.meal.invites.length;
    command(store, "tick", system, now + 60_000);
    expect(store.requests.meal.invites).toHaveLength(count);
  });
  it("reports an unfilled request when the only helper has permanently disabled invitations", () => {
    const store = setup();
    store.context.helpers.find(h => h.id === "nikki")!.notifications.invitationsPerDay = 0;
    recruit(store);
    expect(store.requests.meal.status).toBe("unfilled");
    expect(store.requests.meal.invites).toEqual([]);
  });
  it("keeps an earlier unanswered invitation valid when a later wave declines", () => {
    const store = setup("doorstep_errand"); recruit(store);
    command(store, "tick", system, now + 60_000);
    for (const i of [...store.requests.meal.invites].filter(i => i.wave === 2)) command(store, "decline", actor("helper", i.helperId), now + 60_000);
    expect(store.requests.meal.status).toBe("recruiting");
    expect(command(store, "accept", nikki, now + 61_000).ok).toBe(true);
  });
  it("expires pending invitations at the request deadline", () => {
    const store = setup(); recruit(store);
    command(store, "tick", system, now + 600_000);
    expect(store.requests.meal.status).toBe("expired");
    expect(store.requests.meal.invites.every(i => i.status === "expired")).toBe(true);
    expect(command(store, "accept", nikki, now + 600_000).ok).toBe(false);
  });
  it("uses actual dispatch time for widening and does not duplicate polling effects", () => {
    const store = setup("doorstep_errand"); command(store, "approve_request");
    command(store, "dispatch", system, now + 30_000);
    const first = store.requests.meal.invites.length;
    command(store, "tick", system, now + 60_000);
    expect(store.requests.meal.invites).toHaveLength(first);
    command(store, "tick", system, now + 90_000);
    const after = store.notificationIntents.length;
    command(store, "tick", system, now + 91_000);
    expect(store.notificationIntents).toHaveLength(after);
  });
  it("keeps recruiting when quiet-hour deferral can end before the deadline", () => {
    const store = createMatchStore(demoContext(), [demoRequest({ expiresAt: now + 70 * 60_000, window: { start: now + 90 * 60_000, end: now + 120 * 60_000 } })]);
    Object.assign(store.context.helpers.find(h => h.id === "nikki")!.notifications, { quietStart: 12, quietEnd: 13 });
    recruit(store);
    expect(store.requests.meal.status).toBe("recruiting");
    expect(store.requests.meal.invites).toEqual([]);
    command(store, "tick", system, now + 60 * 60_000);
    expect(store.requests.meal.invites.map(i => i.helperId)).toEqual(["nikki"]);
  });
  it("keeps unknown-distance candidates deferred until their information is supplied", () => {
    const store = setup(); delete store.context.relationships.find(r => r.elderId === "gerald" && r.helperId === "nikki")!.distanceKm;
    recruit(store);
    expect(store.requests.meal.status).toBe("recruiting");
    expect(store.requests.meal.invites).toEqual([]);
    store.context.relationships.find(r => r.elderId === "gerald" && r.helperId === "nikki")!.distanceKm = 0.1;
    command(store, "tick", system, now + 1);
    expect(store.requests.meal.invites.map(i => i.helperId)).toEqual(["nikki"]);
  });
  it.each([false, true])("keeps expiring capacity deferred with missing distance=%s", (missingDistance) => {
    const ctx = demoContext(); Object.assign(ctx.relationships.find(r => r.elderId === "rose")!, { permissions: ["meal_preparation"], homeVisitAllowed: true });
    if (missingDistance) delete ctx.relationships.find(r => r.elderId === "rose")!.distanceKm;
    const store = createMatchStore(ctx, [demoRequest(), demoRequest({ id: "rose-meal", elderId: "rose" })]);
    recruit(store); command(store, "accept", nikki);
    const roseCommand = (action: MatchCommand["action"], at: number) => applyMatchCommand(store, { requestId: "rose-meal", action, actor: action === "approve_request" ? actor("elder", "rose") : system, revision: 1, expectedVersion: store.requests["rose-meal"].version, idempotencyKey: `rose-${action}-${at}` }, at);
    expect(roseCommand("approve_request", now).ok).toBe(true);
    expect(roseCommand("dispatch", now).status).toBe("recruiting");
    if (missingDistance) store.context.relationships.find(r => r.elderId === "rose")!.distanceKm = 1;
    expect(roseCommand("tick", now + 120_000).ok).toBe(true);
    expect(store.requests["rose-meal"].invites.map(i => i.helperId)).toEqual(["nikki"]);
  });
  it("retains return-travel occupancy after support is marked completed", () => {
    const store = createMatchStore(demoContext(), [demoRequest(), demoRequest({ id: "rose-call", elderId: "rose", task: "conversation", mode: "phone", window: { start: now + 61 * 60_000, end: now + 91 * 60_000 }, expiresAt: now + 65 * 60_000 })]);
    recruit(store);
    const roseCommand = (action: MatchCommand["action"], who: MatchCommand["actor"], at = now) => applyMatchCommand(store, { requestId: "rose-call", action, actor: who, revision: 1, expectedVersion: store.requests["rose-call"].version, idempotencyKey: `rose-${action}` }, at);
    roseCommand("approve_request", actor("elder", "rose")); roseCommand("dispatch", system);
    command(store, "accept", nikki); command(store, "confirm");
    command(store, "complete", nikki, now + 60 * 60_000);
    expect(roseCommand("accept", nikki, now + 60 * 60_000).ok).toBe(false);
  });
  it("does not send an immediate proactive reminder after an invitation", () => {
    const store = setup("doorstep_errand"); recruit(store);
    command(store, "remind", system, now + 1);
    expect(store.notificationIntents.filter(n => n.type === "reminder")).toEqual([]);
  });
  it("keeps proposal delivery deduplicated and allows pause after delivery", () => {
    const store = setup();
    const proposal = suggestCheckins(store.context, now).proposals[0];
    const input = { actor: system, proposalId: proposal.id, action: "deliver" };
    expect(applySuggestionAction(store, input, now).ok).toBe(true);
    expect(applySuggestionAction(store, input, now).ok).toBe(true);
    expect(store.notificationIntents.filter(i => i.type === "proposal")).toHaveLength(1);
    expect(applySuggestionAction(store, { actor: elder, proposalId: proposal.id, action: "pause" }, now).ok).toBe(true);
    expect(store.context.elders[0].suggestionsPaused).toBe(true);
    expect(store.notificationIntents.filter(i => i.type === "invitation")).toEqual([]);
  });
  it("records explicit feedback for future recommendations", () => {
    const store = setup(); recruit(store); command(store, "accept", nikki); command(store, "confirm");
    command(store, "complete", nikki, demoRequest().window.end);
    expect(command(store, "feedback", elder, demoRequest().window.end, { meetAgain: "no" }).ok).toBe(true);
    expect(store.context.interactions.find(e => e.type === "feedback")?.meetAgain).toBe("no");
  });
  it("does not expose observations or exact addresses in public state", () => {
    const store = setup(); recruit(store); command(store, "accept", nikki); command(store, "confirm");
    const view = JSON.stringify(publicMatchState(store));
    expect(view).not.toContain("Fictional Lane"); expect(view).not.toContain("mock_wearable"); expect(view).not.toContain("coverage");
  });
});
