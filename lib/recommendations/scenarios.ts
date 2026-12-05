import { demoContext, demoRequest, DEMO_NOW } from "./fixtures";
import { recommendHelpers, recommendCompanions, assessCircleCoverage } from "./recommend";
import { suggestCheckins } from "./checkins";
import { applyMatchCommand, applySuggestionAction, createMatchStore, publicMatchState, type MatchCommand, type MatchStore } from "./lifecycle";
import { windowSchema, type TimeWindow } from "./contracts";

/** Compute demo measurements from records. Every ratio includes its observation window. */
export function measureScenarios(store: MatchStore, window: TimeWindow) {
  windowSchema.parse(window);
  const inWindow = (at: number | undefined) => at !== undefined && at >= window.start && at <= window.end;
  const records = Object.values(store.requests);
  const approved = records.filter(r => inWindow(r.approvedAt));
  const cancelled = approved.filter(r => r.status === "cancelled");
  const activeApproved = approved.filter(r => r.status !== "cancelled");
  const matched = activeApproved.filter(r => inWindow(r.matchedAt));
  const due = matched.filter(r => {
    const end = r.request.window.start + r.request.durationMinutes * 60_000;
    return end >= window.start && end <= window.end;
  });
  const completed = due.filter(r => r.status === "completed" && inWindow(r.completedAt));
  const ratio = (numerator: number, denominator: number, meaning: string) => ({ numerator, denominator, value: denominator ? numerator / denominator : null, meaning, window });
  const matchedRecords = records.filter(r => ["matched", "completed"].includes(r.status));
  const consentFailures = matchedRecords.filter(r => !r.approvals.some(a => a.scope === "request" && a.revision === r.request.revision && !a.withdrawn) || !r.approvals.some(a => a.scope === "offer" && a.actorId === r.assignedHelperId && a.revision === r.request.revision && !a.withdrawn) || !r.approvals.some(a => a.scope === "match" && a.revision === r.request.revision && !a.withdrawn)).length;
  const permissionFailures = matchedRecords.filter(r => {
    const context = { ...store.context, bookings: store.context.bookings.filter(b => b.requestId !== r.request.id) };
    return !recommendHelpers(context, r.request, r.matchedAt!).candidates.find(c => c.helperId === r.assignedHelperId)?.eligible;
  }).length;
  const publicView = JSON.stringify(publicMatchState(store));
  const privacyProjectionFailures = Object.values(store.privateAddresses).filter(address => publicView.includes(address)).length;
  const bookings = store.context.bookings.filter(b => b.status === "matched" || b.status === "reserved");
  let doubleAssignmentFailures = 0;
  for (let i = 0; i < bookings.length; i++) for (let j = i + 1; j < bookings.length; j++) if (bookings[i].requestId === bookings[j].requestId || (bookings[i].helperId === bookings[j].helperId && bookings[i].start < bookings[j].end && bookings[j].start < bookings[i].end)) doubleAssignmentFailures++;
  return {
    synthetic: true, window,
    confirmationTimeMs: { values: matched.map(r => r.matchedAt! - r.approvedAt!), numerator: matched.reduce((n, r) => n + r.matchedAt! - r.approvedAt!, 0), denominator: matched.length, window, meaning: "Milliseconds from approved request to mutual confirmation for matches confirmed in this window" },
    matchRate: ratio(matched.length, activeApproved.length, "Confirmed matches / approved non-cancelled requests in this window"),
    completionRate: ratio(completed.length, due.length, "Completed support / confirmed support due in this window"),
    unfilled: activeApproved.filter(r => r.status === "unfilled").length,
    expired: activeApproved.filter(r => r.status === "expired").length,
    pending: activeApproved.filter(r => ["recruiting", "reserved_pending_elder", "review_required"].includes(r.status)).length,
    cancelled: cancelled.length,
    awaitingApproval: records.filter(r => r.status === "awaiting_request_approval").length,
    notificationsPerHelper: store.context.helpers.map(h => ({ helperId: h.id, invitations: store.context.notifications.filter(n => n.type === "invitation" && n.recipientId === h.id && inWindow(n.at)).length, reminders: store.context.notifications.filter(n => n.type === "reminder" && n.recipientId === h.id && inWindow(n.at)).length, window })),
    safety: { consentFailures, permissionFailures, privacyProjectionFailures, doubleAssignmentFailures },
    note: "Synthetic demonstration measurements. They are not real-world impact estimates.",
  };
}

/** Fake clock and explicit actors make every scenario repeatable without an API key. */
export function runScenarios() {
  let now = DEMO_NOW, key = 0;
  const elder = { role: "elder", id: "gerald", simulated: true } as const;
  const system = { role: "system", id: "harness", simulated: true } as const;
  const helper = (id: string) => ({ role: "helper", id, simulated: true } as const);
  const send = (store: MatchStore, action: MatchCommand["action"], actor: MatchCommand["actor"], requestId = "meal") => {
    const r = store.requests[requestId];
    const result = applyMatchCommand(store, { action, actor, requestId, expectedVersion: r.version, revision: r.request.revision, idempotencyKey: `scenario-${++key}` }, now);
    if (!result.ok) throw new Error(`Scenario ${action}: ${result.code}`);
    return result;
  };
  const meal = createMatchStore(demoContext(), [demoRequest()], { gerald: "7 Fictional Lane, Demo Town" });
  const mealRanking = recommendHelpers(meal.context, demoRequest(), now);
  const transitions = [meal.requests.meal.status];
  send(meal, "approve_request", elder); transitions.push(meal.requests.meal.status);
  send(meal, "dispatch", system);
  now += 10_000; send(meal, "accept", helper("nikki")); transitions.push(meal.requests.meal.status);
  now += 15_000; send(meal, "confirm", elder); transitions.push(meal.requests.meal.status);
  now = demoRequest().window.end; send(meal, "complete", helper("nikki")); transitions.push(meal.requests.meal.status);

  now = DEMO_NOW;
  const monitoring = createMatchStore(demoContext(), [demoRequest({ source: "monitoring" })]);
  const proposal = suggestCheckins(monitoring.context, now).proposals.find(p => p.source === "monitoring")!;
  applySuggestionAction(monitoring, { actor: system, proposalId: proposal.id, action: "deliver" }, now);
  const companion = recommendCompanions(demoContext(), demoRequest({ task: "social_visit" }), now);
  const coverage = assessCircleCoverage(demoContext(), "gerald", demoRequest().window, now);
  const mealCoverage = coverage.coverage.find(c => c.task === "meal_preparation" && c.mode === "in_person")!;

  const race = createMatchStore(demoContext(), [demoRequest({ task: "doorstep_errand" })]);
  send(race, "approve_request", elder); send(race, "dispatch", system);
  const version = race.requests.meal.version;
  now += 10_000;
  const responses = ["nikki", "sam"].map(id => applyMatchCommand(race, { action: "accept", actor: helper(id), requestId: "meal", revision: 1, expectedVersion: version, idempotencyKey: `race-${id}` }, now));
  now += 15_000; send(race, "confirm", elder);
  const window = { start: DEMO_NOW, end: DEMO_NOW + 2 * 3_600_000 };
  return {
    synthetic: true,
    labels: "Every profile, observation, capability verification, actor, notification, and outcome is synthetic.",
    scenarios: {
      meal: { helperId: meal.requests.meal.assignedHelperId, transitions, ranking: mealRanking, state: publicMatchState(meal), notificationIntents: meal.notificationIntents },
      monitoring: { proposal, helperInvitations: monitoring.notificationIntents.filter(n => n.type === "invitation").length, notificationIntents: monitoring.notificationIntents, state: publicMatchState(monitoring) },
      companionship: { helperId: companion.candidates.find(c => c.eligible)?.helperId, ranking: companion },
      coverage: { ...mealCoverage, fullReport: coverage },
      race: { successfulAcceptances: responses.filter(r => r.ok).length, confirmedAssignments: Object.values(race.requests).filter(r => r.status === "matched").length, responses, state: publicMatchState(race), notificationIntents: race.notificationIntents },
    },
    metrics: { meal: measureScenarios(meal, window), race: measureScenarios(race, window), monitoring: measureScenarios(monitoring, window) },
  };
}
