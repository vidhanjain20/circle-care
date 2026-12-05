import { catalogue, contextSchema, policy, requestSchema, windowSchema, type Context, type Elder, type Helper, type Mode, type Recommendation, type RecommendationCandidate, type Relationship, type SupportRequest, type Task, type TimeWindow } from "./contracts";

const HOUR = 3_600_000;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const relationshipTier = (r?: Relationship): 1 | 2 | 3 => r?.type === "family" || r?.designated ? 1 : r?.type === "friend" || r?.type === "neighbour" ? 2 : 3;
export const localDay = (at: number, timezone = policy.timezone as string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);

/** Notification delivery is simulated by the command harness. Recommendations never deliver. */
export function notificationAllowed(ctx: Context, recipient: Helper | Elder, type: "invitation" | "reminder" | "coordinator" | "proposal", elderId: string, now: number, tier: 1 | 2 | 3 = 3): boolean {
  const settings = recipient.notifications;
  if (!settings.enabled) return false;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: settings.timezone, hour: "2-digit", hourCycle: "h23" }).format(now));
  const inQuiet = (start: number, end: number) => start === end ? false : start < end ? hour >= start && hour < end : hour >= start || hour < end;
  if (inQuiet(policy.quietStart, policy.quietEnd) || inQuiet(settings.quietStart ?? policy.quietStart, settings.quietEnd ?? policy.quietEnd)) return false;
  const history = ctx.notifications.filter(n => n.recipientId === recipient.id && n.at <= now);
  const today = history.filter(n => localDay(n.at, settings.timezone) === localDay(now, settings.timezone));
  if (type === "invitation" && today.filter(n => n.type === type).length >= Math.min(policy.invitationsPerDay, settings.invitationsPerDay ?? Infinity)) return false;
  if (type === "reminder") {
    if (today.filter(n => n.type === type).length >= Math.min(policy.remindersPerDay, settings.remindersPerDay ?? Infinity)) return false;
    const last = Math.max(-Infinity, ...history.filter(n => (n.type === "reminder" || n.type === "invitation") && n.elderId === elderId).map(n => n.at));
    if (now - last < Math.max(policy.pairReminderHours[tier], settings.pairReminderHours ?? 0) * HOUR) return false;
  }
  if (type === "proposal") {
    const last = Math.max(-Infinity, ...history.filter(n => n.type === "proposal").map(n => n.at), ...ctx.proposalHistory.filter(p => p.elderId === elderId && p.at <= now).map(p => p.at));
    if (now - last < policy.proposalGapMs) return false;
  }
  return true;
}

function preferenceFit(preferences: Elder["preferences"], request: SupportRequest): number {
  const values: number[] = [];
  if (preferences.tasks) values.push(preferences.tasks.includes(request.task) ? 1 : 0);
  if (preferences.modes) values.push(preferences.modes.includes(request.mode) ? 1 : 0);
  if (request.activity && preferences.activities) values.push(preferences.activities.includes(request.activity) ? 1 : 0);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0.5;
}
function communicationFit(person: Elder | Helper, mode: Mode): number {
  return person.preferences.modes ? Number(person.preferences.modes.includes(mode)) : 0.5;
}
function latestFeedback(ctx: Context, request: SupportRequest, helperId: string, actor: "elder" | "helper", now: number, activity?: string) {
  return ctx.interactions.filter(e => e.type === "feedback" && e.elderId === request.elderId && e.helperId === helperId && e.actor === actor && e.at <= now && e.activity === activity && e.meetAgain !== undefined).sort((a, b) => b.at - a.at || b.id.localeCompare(a.id))[0]?.meetAgain;
}

function evaluate(ctx: Context, elder: Elder, helper: Helper, request: SupportRequest, now: number, companion: boolean): RecommendationCandidate {
  const rel = ctx.relationships.find(r => r.elderId === elder.id && r.helperId === helper.id);
  const rule = catalogue[request.task];
  const c: RecommendationCandidate = { helperId: helper.id, eligible: true, eligibility: "eligible", structural: true, available: true, tier: relationshipTier(rel), score: 0, components: {}, reasons: [], missingInformation: [], invitationReady: true, activities: [], lastInvitationAt: null, travelMinutes: null };
  let unknown = false, review = false, hard = false, unavailable = false;
  const exclude = (code: string, text: string, stage: "structural" | "available" | "review" | "unknown" = "structural") => {
    c.reasons.push({ code, text });
    if (stage === "unknown") { unknown = true; c.structural = false; }
    else if (stage === "available") { unavailable = true; c.available = false; }
    else { c.structural = false; if (stage === "review") review = true; else hard = true; }
  };
  if (!rel?.approved) exclude("CIRCLE_NOT_APPROVED", "Not an approved member of this circle");
  if (rel?.blocked || elder.excludedHelpers.includes(helper.id)) exclude("PAIR_EXCLUDED", "This pairing is excluded");
  if (!rule.modes.includes(request.mode) || !helper.tasks.includes(request.task)) exclude("TASK_NOT_OFFERED", "This task is not offered");
  if (!helper.modes.includes(request.mode) || !elder.modes.includes(request.mode)) exclude("MODE_UNSUPPORTED", "The requested communication mode is not supported");
  if (elder.essentialLanguage && !helper.languages.includes(elder.essentialLanguage)) exclude("COMMUNICATION_REQUIREMENT", "An essential communication requirement is not met");
  if (!rel?.permissions.includes(request.task)) exclude("PERMISSION_MISSING", "Task permission is required", rule.capability ? "review" : "structural");
  if (rule.home && request.mode === "in_person" && !rel?.homeVisitAllowed) exclude("PERMISSION_MISSING", "Home-visit permission is required", rule.capability ? "review" : "structural");
  if (rule.capability && !helper.evidence.some(e => e.task === request.task && e.verified && e.simulated && e.expiresAt > now && (!rule.professional || e.professional))) exclude("CAPABILITY_REVIEW", "Exact task capability evidence needs review", "review");
  for (const actor of ["elder", "helper"] as const) if (latestFeedback(ctx, request, helper.id, actor, now) === "no") exclude("PAIR_DECLINED", "A person asked not to repeat this pairing");
  if (request.activity && (elder.preferences.avoidedActivities.includes(request.activity) || helper.preferences.avoidedActivities.includes(request.activity) || (["elder", "helper"] as const).some(actor => latestFeedback(ctx, request, helper.id, actor, now, request.activity) === "no"))) exclude("ACTIVITY_EXCLUDED", "The requested activity is excluded for this pairing");

  let travelFit = 1;
  if (request.mode === "in_person") {
    const maxKm = Math.min(elder.maxKm, helper.maxKm, rule.maxKm);
    const maxMinutes = Math.min(elder.maxTravelMinutes, helper.maxTravelMinutes, rule.maxMinutes);
    if (maxKm <= 0 || maxMinutes <= 0) exclude("TRAVEL_LIMIT_INVALID", "Travel limits need clarification");
    if (rel?.distanceKm === undefined) { c.missingInformation.push("distanceKm"); exclude("DATA_MISSING", "Distance information is missing", "unknown"); }
    else {
      if (rel.distanceKm > maxKm) exclude("TOO_FAR", "Outside an applicable travel limit");
      travelFit = maxKm > 0 ? clamp(1 - rel.distanceKm / maxKm) : 0;
    }
    const fresh = rel?.travel && rel.travel.recordedAt <= now && now - rel.travel.recordedAt <= policy.travelFreshMs;
    c.travelMinutes = fresh ? rel!.travel!.minutes : rel?.helperTravelAllowanceMinutes ?? null;
    if (c.travelMinutes === null) {
      c.invitationReady = false; c.missingInformation.push("travelMinutes");
      c.reasons.push({ code: "DATA_MISSING", text: "Travel time is unknown; confirm a travel allowance before inviting" });
    } else {
      if (c.travelMinutes > maxMinutes) exclude("TOO_FAR", "Outside an applicable travel-time limit");
      travelFit = maxMinutes > 0 ? clamp(1 - c.travelMinutes / maxMinutes) : 0;
    }
  }
  const travelMs = (c.travelMinutes ?? 0) * 60_000; // Unknown remains provisional; it never permits an invitation.
  const start = request.window.start - travelMs;
  const end = request.window.start + request.durationMinutes * 60_000 + travelMs;
  if (request.mode === "in_person" && c.travelMinutes !== null && start < now) exclude("UNAVAILABLE", "The required travel departure time has passed", "available");
  if (!helper.availability.some(w => w.start <= start && w.end >= end)) exclude("UNAVAILABLE", "The full support and travel period is not available", "available");
  const bookings = ctx.bookings.filter(b => b.helperId === helper.id && (b.status !== "reserved" || (b.holdUntil ?? 0) > now));
  if (bookings.filter(b => b.start < end && b.end > start).length >= policy.concurrentTasks) exclude("CAPACITY_FULL", "Another commitment overlaps this period", "available");
  const committed = bookings.filter(b => localDay(b.start, helper.notifications.timezone) === localDay(request.window.start, helper.notifications.timezone)).reduce((n, b) => n + b.minutes, 0);
  if (committed + request.durationMinutes > helper.dailyBudgetMinutes) exclude("CAPACITY_FULL", "This would exceed the daily support budget", "available");
  if (request.expiresAt <= now || request.window.start < now) exclude("REQUEST_EXPIRED", "The request or support window has expired", "available");
  const invitations = ctx.notifications.filter(n => n.type === "invitation" && n.elderId === elder.id && n.recipientId === helper.id);
  const future = invitations.some(n => n.at > now);
  c.lastInvitationAt = invitations.length ? Math.max(...invitations.map(n => n.at)) : null;
  const rotation = future ? 0 : c.lastInvitationAt === null ? 1 : clamp((now - c.lastInvitationAt) / (policy.rotationHours * HOUR));
  if (future) c.reasons.push({ code: "DATA_INVALID", text: "A future invitation timestamp cannot add a rotation bonus" });
  if (!notificationAllowed(ctx, helper, "invitation", elder.id, now, c.tier)) {
    c.invitationReady = false; c.reasons.push({ code: "NOTIFICATION_DEFERRED", text: "Notification preferences or limits defer this invitation" });
  }
  if (companion) {
    const a = new Set(elder.interests), b = new Set(helper.interests);
    const common = [...a].filter(i => b.has(i));
    const overlap = !a.size || !b.size ? 0.5 : common.length / new Set([...a, ...b]).size;
    c.activities = common.filter(activity => !elder.preferences.avoidedActivities.includes(activity) && !helper.preferences.avoidedActivities.includes(activity) && !["elder", "helper"].some(actor => latestFeedback(ctx, request, helper.id, actor as "elder" | "helper", now, activity) === "no")).sort().slice(0, 3);
    if (!c.activities.length) c.activities = ["conversation"];
    const feedback = Math.min(...(["elder", "helper"] as const).map(actor => latestFeedback(ctx, request, helper.id, actor, now) === "yes" ? 1 : 0.5));
    c.components = { interestOverlap: overlap, communicationFit: Math.min(communicationFit(elder, request.mode), communicationFit(helper, request.mode)), mutualFeedback: feedback, requestRotation: rotation };
    c.score = 100 * Object.entries(policy.companionWeights).reduce((n, [key, weight]) => n + weight * clamp(c.components[key]), 0);
    c.reasons.push({ code: "SHARED_INTERESTS", text: common.length ? `Declared common interests: ${common.join(", ")}` : "Interests are unknown or do not overlap; offer a conversation" });
  } else {
    c.components = { travelFit, mutualPreferenceFit: Math.min(preferenceFit(elder.preferences, request), preferenceFit(helper.preferences, request)), requestRotation: rotation, spareCapacity: clamp(1 - committed / helper.dailyBudgetMinutes) };
    c.score = 100 * Object.entries(policy.requestWeights).reduce((n, [key, weight]) => n + weight * clamp(c.components[key]), 0);
  }
  c.eligible = !(hard || review || unknown || unavailable);
  c.eligibility = hard || unavailable ? "excluded" : review ? "review_required" : unknown ? "unknown" : "eligible";
  c.available = c.structural && c.available;
  c.invitationReady &&= c.eligible;
  if (c.eligible) c.reasons.push({ code: "RANK_FACTORS", text: `Priority ${c.tier}; ranking uses ${Object.keys(c.components).join(", ")}. Scores are demo ranking values.` });
  return c;
}

function recommend(context: Context, input: SupportRequest, now: number, companion: boolean): Recommendation {
  if (!Number.isFinite(now) || now < 0) throw new Error("Invalid evaluation time");
  const ctx = contextSchema.parse(context), request = requestSchema.parse(input);
  const elder = ctx.elders.find(e => e.id === request.elderId);
  if (!elder) throw new Error("Unknown elder");
  return { mode: companion ? "companionship" : "request", evaluatedAt: now, policyVersion: policy.version, requestId: request.id,
    candidates: ctx.helpers.map(h => evaluate(ctx, elder, h, request, now, companion)).sort((a, b) => Number(b.eligible) - Number(a.eligible) || a.tier - b.tier || b.score - a.score || (a.lastInvitationAt ?? -Infinity) - (b.lastInvitationAt ?? -Infinity) || a.helperId.localeCompare(b.helperId)) };
}
export const recommendHelpers = (context: Context, request: SupportRequest, now: number): Recommendation => recommend(context, request, now, false);
export const recommendCompanions = (context: Context, request: SupportRequest, now: number): Recommendation => recommend(context, request, now, true);

export function assessCircleCoverage(context: Context, elderId: string, window: TimeWindow, now: number) {
  const ctx = contextSchema.parse(context); windowSchema.parse(window);
  const coverage = (Object.keys(catalogue) as Task[]).flatMap(task => catalogue[task].modes.map(mode => {
    const result = recommendHelpers(ctx, { id: "coverage", elderId, revision: 1, source: "manual", task, mode, window, durationMinutes: (window.end - window.start) / 60_000, expiresAt: Math.max(window.end, now + 1), description: "Coverage planning" }, now);
    const candidates = result.candidates;
    const unknown = candidates.some(c => c.eligibility === "unknown" || (c.eligible && c.missingInformation.length > 0));
    const structural = candidates.filter(c => c.structural).length;
    const available = candidates.filter(c => c.available).length;
    const contactable = candidates.filter(c => c.invitationReady).length;
    return { task, mode, structural, available, contactable, status: unknown ? "unknown" : available < policy.coverageTarget ? "gap" : "covered", suggestion: unknown ? "Confirm missing capability, travel, or availability information." : available < policy.coverageTarget ? `${available} approved ${available === 1 ? "person can" : "people can"} support ${task} during this time. Consider another trusted contact with this capability or another time.` : "The demo coverage target is met." };
  }));
  const completed = ctx.interactions.filter(i => i.elderId === elderId && i.type === "completed" && i.helperId && i.at <= now);
  const counts = new Map<string, number>();
  for (const event of completed) counts.set(event.helperId!, (counts.get(event.helperId!) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const dependence = completed.length < policy.dependenceMinTasks ? { status: "insufficient_history", completed: completed.length, share: null, helperId: null } : { status: top[1] / completed.length >= policy.dependenceShare ? "concentrated" : "distributed", completed: completed.length, share: top[1] / completed.length, helperId: top[0] };
  return { elderId, evaluatedAt: now, policyVersion: policy.version, window, coverage, dependence, note: "Synthetic demo planning rules; not validated risk indicators. No invitations or memberships changed." };
}
