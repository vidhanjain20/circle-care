import { z } from "zod";
import { contextSchema, interactionSchema, policy, requestSchema, type Context, type Notification, type SupportRequest } from "./contracts";
import { notificationAllowed, recommendHelpers, relationshipTier } from "./recommend";
import { suggestCheckins, type CheckinProposal } from "./checkins";

export type MatchStatus = "draft" | "awaiting_request_approval" | "recruiting" | "reserved_pending_elder" | "matched" | "completed" | "needs_clarification" | "review_required" | "cancelled" | "expired" | "unfilled";
const actorSchema = z.object({ role: z.enum(["elder", "helper", "coordinator", "system"]), id: z.string().min(1), simulated: z.literal(true) });
export const commandSchema = z.object({
  requestId: z.string().min(1), idempotencyKey: z.string().min(1).max(200), revision: z.number().int().positive(), expectedVersion: z.number().int().nonnegative(), actor: actorSchema,
  action: z.enum(["approve_request", "dispatch", "accept", "decline", "confirm", "reject", "cancel", "tick", "revise", "extend", "complete", "feedback", "remind"]),
  replacement: requestSchema.optional(), meetAgain: z.enum(["yes", "no", "unknown"]).optional(), activity: z.string().optional(),
}).strict();
export type MatchCommand = z.infer<typeof commandSchema>;
type Actor = MatchCommand["actor"];
type Approval = { revision: number; actorId: string; scope: "request" | "offer" | "match"; plan: string; at: number; withdrawn: boolean };
type Invitation = { id: string; helperId: string; revision: number; wave: number; status: "asked" | "offered" | "declined" | "covered" | "expired" | "cancelled"; dispatchedAt: number; expiresAt: number };
export type RuntimeRequest = { request: SupportRequest; version: number; status: MatchStatus; approvals: Approval[]; invites: Invitation[]; rejectedHelpers: string[]; reservation?: { helperId: string; expiresAt: number; plan: string }; assignedHelperId?: string; approvedAt?: number; matchedAt?: number; completedAt?: number; lastDispatchAt?: number };
export type NotificationIntent = Notification & { text: string; simulated: true };
export type CommandResult = { ok: boolean; code: string; status?: MatchStatus; version?: number; reservationHelperId?: string; assignedHelperId?: string; notificationIntents: NotificationIntent[]; replayed?: boolean };
export type MatchStore = { context: Context; requests: Record<string, RuntimeRequest>; notificationIntents: NotificationIntent[]; processed: Record<string, { fingerprint: string; result: CommandResult }>; suggestions: Record<string, { proposal: CheckinProposal; action: string }>; privateAddresses: Record<string, string> };

/** Single-process transaction store. Simulated actor IDs are not production authentication. */
export function createMatchStore(context: Context, requests: SupportRequest[], addresses: Record<string, string> = {}): MatchStore {
  const ctx = contextSchema.parse(context);
  const parsed = z.array(requestSchema).parse(requests);
  if (new Set(parsed.map(r => r.id)).size !== parsed.length) throw new Error("Duplicate request ID");
  if (parsed.some(r => !ctx.elders.some(e => e.id === r.elderId))) throw new Error("Unknown request owner");
  return { context: ctx, requests: Object.fromEntries(parsed.map(request => [request.id, { request, version: 0, status: "awaiting_request_approval", approvals: [], invites: [], rejectedHelpers: [] }])), notificationIntents: [], processed: {}, suggestions: {}, privateAddresses: z.record(z.string(), z.string()).parse(addresses) };
}
const snapshot = (r: SupportRequest, helperId?: string) => JSON.stringify({ requestId: r.id, elderId: r.elderId, revision: r.revision, task: r.task, mode: r.mode, durationMinutes: r.durationMinutes, window: r.window, description: r.description, activity: r.activity, ...(helperId ? { helperId } : {}) });
function fail(code: string): never { throw new Error(code); }
function requestApproved(r: RuntimeRequest) { return r.approvals.some(a => a.scope === "request" && !a.withdrawn && a.revision === r.request.revision && a.plan === snapshot(r.request)); }
function release(store: MatchStore, r: RuntimeRequest, reject = false) {
  const helperId = r.reservation?.helperId;
  store.context.bookings = store.context.bookings.filter(b => !(b.requestId === r.request.id && b.status === "reserved"));
  if (helperId) {
    r.invites.filter(i => i.helperId === helperId && i.status === "offered").forEach(i => { i.status = reject ? "declined" : "expired"; });
    r.approvals.filter(a => a.scope !== "request" && a.actorId === helperId).forEach(a => { a.withdrawn = true; });
    if (reject && !r.rejectedHelpers.includes(helperId)) r.rejectedHelpers.push(helperId);
  }
  delete r.reservation;
}
function expire(store: MatchStore, r: RuntimeRequest, now: number) {
  if (["matched", "completed", "cancelled", "expired", "unfilled"].includes(r.status)) return;
  if (r.request.expiresAt <= now) {
    release(store, r); r.status = "expired";
    r.invites.filter(i => i.status === "asked" || i.status === "offered").forEach(i => { i.status = "expired"; });
    r.approvals.forEach(a => { a.withdrawn = true; });
  } else if (r.reservation && r.reservation.expiresAt <= now) { release(store, r); r.status = "recruiting"; }
}
function emit(store: MatchStore, intent: NotificationIntent) {
  if (store.context.notifications.some(n => n.id === intent.id)) return;
  store.context.notifications.push({ id: intent.id, type: intent.type, recipientId: intent.recipientId, elderId: intent.elderId, at: intent.at, requestId: intent.requestId, revision: intent.revision, transition: intent.transition });
  store.notificationIntents.push(intent);
}
function coordinatorUpdates(store: MatchStore, r: RuntimeRequest, now: number) {
  for (const rel of store.context.relationships.filter(rel => rel.elderId === r.request.elderId && rel.approved && !rel.blocked && rel.coordinator && rel.shareUpdates)) {
    const helper = store.context.helpers.find(h => h.id === rel.helperId);
    if (!helper || !notificationAllowed(store.context, helper, "coordinator", rel.elderId, now)) continue;
    // No monitoring provenance or sensitive details enter a coordinator message.
    emit(store, { id: `coordinator:${r.request.id}:${r.request.revision}:${r.status}:${helper.id}`, type: "coordinator", recipientId: helper.id, elderId: rel.elderId, requestId: r.request.id, revision: r.request.revision, transition: r.status, at: now, text: `Support request status: ${r.status}.`, simulated: true });
  }
}
function eligibleCandidate(store: MatchStore, r: RuntimeRequest, helperId: string, now: number) {
  const context = { ...store.context, bookings: store.context.bookings.filter(b => !(b.requestId === r.request.id && b.helperId === helperId && b.status === "reserved")) };
  return recommendHelpers(context, r.request, now).candidates.find(c => c.helperId === helperId);
}

/** Check whether a deferred recipient could be contactable before the deadline. */
function futureNotificationPossible(store: MatchStore, r: RuntimeRequest, helperId: string, tier: 1 | 2 | 3, now: number) {
  const helper = store.context.helpers.find(h => h.id === helperId)!;
  if (!helper.notifications.enabled || helper.notifications.invitationsPerDay === 0) return false;
  // A request's deadline is finite. Sample at minute boundaries, when quiet-hour rules can change.
  for (let at = Math.floor(now / 60_000) * 60_000 + 60_000; at < Math.min(r.request.expiresAt, r.request.window.start, now + 48 * 3_600_000); at += 60_000) {
    if (notificationAllowed(store.context, helper, "invitation", r.request.elderId, at, tier)) return true;
  }
  return false;
}
function dispatch(store: MatchStore, r: RuntimeRequest, now: number) {
  if (r.status === "reserved_pending_elder") return;
  if (r.status !== "recruiting" || !requestApproved(r)) fail("REQUEST_APPROVAL_REQUIRED");
  const currentInvites = r.invites.filter(i => i.revision === r.request.revision);
  const latest = Math.max(0, ...currentInvites.map(i => i.wave));
  const latestInvites = currentInvites.filter(i => i.wave === latest);
  const allDeclined = latestInvites.length > 0 && latestInvites.every(i => i.status === "declined" || i.status === "expired");
  if (r.lastDispatchAt !== undefined && now - r.lastDispatchAt < policy.wideningMs && !allDeclined) return;
  const evaluated = recommendHelpers(store.context, r.request, now).candidates;
  const remaining = evaluated.filter(c => (c.eligible || c.eligibility === "unknown") && !r.rejectedHelpers.includes(c.helperId) && !currentInvites.some(i => i.helperId === c.helperId));
  const selected = remaining.filter(c => c.invitationReady).slice(0, policy.waveSize);
  for (const candidate of selected) {
    const id = `invitation:${r.request.id}:${r.request.revision}:${candidate.helperId}`;
    r.invites.push({ id, helperId: candidate.helperId, revision: r.request.revision, wave: latest + 1, status: "asked", dispatchedAt: now, expiresAt: r.request.expiresAt });
    emit(store, { id, type: "invitation", recipientId: candidate.helperId, elderId: r.request.elderId, requestId: r.request.id, revision: r.request.revision, at: now, text: `Would you like to help with ${r.request.task.replaceAll("_", " ")}? Mode: ${r.request.mode}. Duration: ${r.request.durationMinutes} minutes. Proposed start: ${new Date(r.request.window.start).toISOString()}.`, simulated: true });
  }
  if (selected.length) r.lastDispatchAt = now;
  const pending = r.invites.some(i => i.revision === r.request.revision && i.status === "asked" && i.expiresAt > now);
  const holdExpiries = [...new Set(store.context.bookings.filter(b => b.status === "reserved" && b.holdUntil !== undefined && b.holdUntil > now && b.holdUntil < Math.min(r.request.expiresAt, r.request.window.start)).map(b => b.holdUntil!))];
  const afterHold = holdExpiries.flatMap(at => recommendHelpers(store.context, r.request, at).candidates.map(candidate => ({ candidate, at })));
  const possible = remaining.some(c => c.invitationReady || c.missingInformation.length > 0 || futureNotificationPossible(store, r, c.helperId, c.tier, now)) || afterHold.some(({ candidate: c, at }) => (c.eligible || c.eligibility === "unknown") && !r.rejectedHelpers.includes(c.helperId) && !currentInvites.some(i => i.helperId === c.helperId) && (c.invitationReady || c.missingInformation.length > 0 || futureNotificationPossible(store, r, c.helperId, c.tier, at)));
  if (!pending && !possible) {
    r.status = evaluated.some(c => c.eligibility === "review_required") ? "review_required" : "unfilled";
  }
}

function execute(store: MatchStore, r: RuntimeRequest, cmd: MatchCommand, now: number) {
  const elderActions = ["approve_request", "confirm", "reject", "cancel", "revise", "extend"];
  if (elderActions.includes(cmd.action) && !(cmd.actor.role === "elder" && cmd.actor.id === r.request.elderId)) fail("ACTOR_NOT_AUTHORISED");
  if (["dispatch", "tick", "remind"].includes(cmd.action) && cmd.actor.role !== "system") fail("ACTOR_NOT_AUTHORISED");
  if (["accept", "decline", "complete"].includes(cmd.action) && (cmd.actor.role !== "helper" || !store.context.helpers.some(h => h.id === cmd.actor.id))) fail("ACTOR_NOT_AUTHORISED");
  if (cmd.action === "feedback" && !((cmd.actor.role === "elder" && cmd.actor.id === r.request.elderId) || (cmd.actor.role === "helper" && cmd.actor.id === r.assignedHelperId))) fail("ACTOR_NOT_AUTHORISED");
  expire(store, r, now);
  switch (cmd.action) {
    case "approve_request": {
      if (r.status !== "awaiting_request_approval") fail("INVALID_STATE");
      r.approvals.push({ scope: "request", actorId: cmd.actor.id, revision: r.request.revision, plan: snapshot(r.request), at: now, withdrawn: false });
      r.approvedAt = now; r.status = "recruiting"; break;
    }
    case "dispatch": dispatch(store, r, now); break;
    case "tick": {
      if (r.status === "recruiting") dispatch(store, r, now);
      break;
    }
    case "accept": {
      if (r.status !== "recruiting" || !requestApproved(r)) fail("REQUEST_NOT_RECRUITING");
      const invite = r.invites.find(i => i.helperId === cmd.actor.id && i.revision === cmd.revision && i.status === "asked" && i.expiresAt > now);
      if (!invite || r.rejectedHelpers.includes(cmd.actor.id)) fail("INVITATION_NOT_VALID");
      const c = eligibleCandidate(store, r, cmd.actor.id, now);
      // An invited person may respond during quiet hours or after their daily delivery cap.
      if (!c?.eligible || c.missingInformation.length) fail("ELIGIBILITY_CHANGED");
      const plan = snapshot(r.request, cmd.actor.id);
      const expiresAt = Math.min(now + policy.reservationMs, r.request.expiresAt);
      r.reservation = { helperId: cmd.actor.id, expiresAt, plan }; r.status = "reserved_pending_elder";
      invite.status = "offered";
      r.approvals.push({ scope: "offer", actorId: cmd.actor.id, revision: cmd.revision, plan, at: now, withdrawn: false });
      const travel = (c.travelMinutes ?? 0) * 60_000;
      store.context.bookings.push({ requestId: r.request.id, elderId: r.request.elderId, helperId: cmd.actor.id, start: r.request.window.start - travel, end: r.request.window.start + r.request.durationMinutes * 60_000 + travel, minutes: r.request.durationMinutes, status: "reserved", holdUntil: expiresAt });
      break;
    }
    case "decline": {
      if (r.status !== "recruiting" && r.status !== "reserved_pending_elder") fail("INVALID_STATE");
      const invite = r.invites.find(i => i.helperId === cmd.actor.id && i.revision === cmd.revision && (i.status === "asked" || i.status === "offered"));
      if (!invite) fail("INVITATION_NOT_VALID");
      if (r.reservation?.helperId === cmd.actor.id) { release(store, r, true); r.status = "recruiting"; }
      invite.status = "declined";
      if (r.status === "recruiting") dispatch(store, r, now);
      break;
    }
    case "confirm": {
      const reservation = r.reservation;
      if (r.status !== "reserved_pending_elder" || !reservation || reservation.expiresAt <= now || !requestApproved(r)) fail("RESERVATION_NOT_VALID");
      const candidate = eligibleCandidate(store, r, reservation.helperId, now);
      if (!candidate?.eligible || candidate.missingInformation.length) fail("ELIGIBILITY_CHANGED");
      const plan = snapshot(r.request, reservation.helperId);
      if (reservation.plan !== plan || !r.approvals.some(a => a.scope === "offer" && !a.withdrawn && a.actorId === reservation.helperId && a.revision === cmd.revision && a.plan === plan)) fail("APPROVAL_STALE");
      const booking = store.context.bookings.find(b => b.requestId === r.request.id && b.helperId === reservation.helperId && b.status === "reserved");
      if (!booking) fail("RESERVATION_NOT_VALID");
      const travel = (candidate.travelMinutes ?? 0) * 60_000;
      booking.start = r.request.window.start - travel;
      booking.end = r.request.window.start + r.request.durationMinutes * 60_000 + travel;
      booking.status = "matched"; delete booking.holdUntil;
      r.approvals.push({ scope: "match", actorId: cmd.actor.id, revision: cmd.revision, plan, at: now, withdrawn: false });
      r.status = "matched"; r.assignedHelperId = reservation.helperId; r.matchedAt = now;
      r.invites.filter(i => i.status === "asked").forEach(i => { i.status = "covered"; });
      delete r.reservation; break;
    }
    case "reject": {
      if (r.status !== "reserved_pending_elder") fail("RESERVATION_NOT_VALID");
      release(store, r, true); r.status = "recruiting";
      // Rejection retains request consent. Existing offers remain available.
      break;
    }
    case "extend": {
      if (!r.reservation || r.status !== "reserved_pending_elder") fail("RESERVATION_NOT_VALID");
      r.reservation.expiresAt = Math.min(now + policy.reservationMs, r.request.expiresAt);
      const booking = store.context.bookings.find(b => b.requestId === r.request.id && b.status === "reserved");
      if (booking) booking.holdUntil = r.reservation.expiresAt;
      break;
    }
    case "cancel": {
      if (["completed", "expired", "cancelled"].includes(r.status)) fail("INVALID_STATE");
      release(store, r); r.status = "cancelled";
      store.context.bookings = store.context.bookings.filter(b => b.requestId !== r.request.id);
      r.approvals.forEach(a => { a.withdrawn = true; });
      r.invites.filter(i => ["asked", "offered", "covered"].includes(i.status)).forEach(i => { i.status = "cancelled"; });
      break;
    }
    case "revise": {
      if (!cmd.replacement || cmd.replacement.id !== r.request.id || cmd.replacement.elderId !== r.request.elderId || cmd.replacement.revision !== r.request.revision + 1 || ["matched", "completed", "cancelled", "expired"].includes(r.status)) fail("INVALID_REVISION");
      release(store, r); r.approvals.forEach(a => { a.withdrawn = true; });
      r.invites.filter(i => i.status === "asked").forEach(i => { i.status = "cancelled"; });
      r.request = cmd.replacement; r.rejectedHelpers = []; r.status = "awaiting_request_approval";
      delete r.lastDispatchAt; delete r.approvedAt; break;
    }
    case "complete": {
      if (r.status !== "matched" || r.assignedHelperId !== cmd.actor.id || now < r.request.window.start + r.request.durationMinutes * 60_000) fail("INVALID_COMPLETION");
      r.status = "completed"; r.completedAt = now;
      store.context.bookings.filter(b => b.requestId === r.request.id).forEach(b => { b.status = "completed"; });
      store.context.interactions.push({ id: `completed:${r.request.id}`, type: "completed", elderId: r.request.elderId, helperId: cmd.actor.id, requestId: r.request.id, at: now });
      break;
    }
    case "feedback": {
      if (r.status !== "completed" || !cmd.meetAgain) fail("INVALID_FEEDBACK");
      store.context.interactions.push(interactionSchema.parse({ id: `feedback:${cmd.idempotencyKey}`, type: "feedback", elderId: r.request.elderId, helperId: r.assignedHelperId, requestId: r.request.id, at: now, actor: cmd.actor.role, meetAgain: cmd.meetAgain, activity: cmd.activity }));
      break;
    }
    case "remind": {
      if (!requestApproved(r) || r.status !== "recruiting" || !suggestCheckins(store.context, now).contactHistory.some(h => h.elderId === r.request.elderId && h.days !== null && h.days >= policy.contactDays)) fail("CHECKIN_NOT_DUE");
      for (const invitation of r.invites.filter(i => i.status === "asked" && i.revision === cmd.revision)) {
        const helper = store.context.helpers.find(h => h.id === invitation.helperId)!;
        const rel = store.context.relationships.find(rel => rel.elderId === r.request.elderId && rel.helperId === helper.id);
        if (!eligibleCandidate(store, r, helper.id, now)?.eligible || !notificationAllowed(store.context, helper, "reminder", r.request.elderId, now, relationshipTier(rel))) continue;
        emit(store, { id: `reminder:${r.request.id}:${cmd.revision}:${helper.id}:${now}`, type: "reminder", recipientId: helper.id, elderId: r.request.elderId, requestId: r.request.id, revision: cmd.revision, at: now, text: "An approved request for company remains open. Would you like to help?", simulated: true });
      }
      break;
    }
  }
}

/** Synchronous copy-then-commit gives atomic version checks within this one store. */
export function applyMatchCommand(store: MatchStore, input: unknown, now: number): CommandResult {
  const parsed = commandSchema.safeParse(input);
  if (!parsed.success || !Number.isFinite(now) || now < 0) return { ok: false, code: "INVALID_INPUT", notificationIntents: [] };
  const cmd = parsed.data, key = `${cmd.requestId}:${cmd.idempotencyKey}`, fingerprint = JSON.stringify(cmd);
  const old = Object.hasOwn(store.processed, key) ? store.processed[key] : undefined;
  if (old) return old.fingerprint === fingerprint ? { ...old.result, notificationIntents: [], replayed: true } : { ok: false, code: "IDEMPOTENCY_CONFLICT", notificationIntents: [] };
  const current = Object.hasOwn(store.requests, cmd.requestId) ? store.requests[cmd.requestId] : undefined;
  if (!current) return { ok: false, code: "REQUEST_NOT_FOUND", notificationIntents: [] };
  const error = (code: string): CommandResult => ({ ok: false, code, status: current.status, version: current.version, notificationIntents: [] });
  if (current.request.revision !== cmd.revision) return error("STALE_REVISION");
  if (current.version !== cmd.expectedVersion) return error("VERSION_CONFLICT");
  const next = structuredClone(store), r = next.requests[cmd.requestId], startIntents = next.notificationIntents.length;
  try {
    contextSchema.parse(next.context);
    execute(next, r, cmd, now);
    r.version += 1;
    coordinatorUpdates(next, r, now);
    const result: CommandResult = { ok: true, code: "OK", status: r.status, version: r.version, notificationIntents: next.notificationIntents.slice(startIntents), ...(r.reservation ? { reservationHelperId: r.reservation.helperId } : {}), ...(r.assignedHelperId ? { assignedHelperId: r.assignedHelperId } : {}) };
    next.processed[key] = { fingerprint, result };
    Object.assign(store, next);
    return result;
  } catch (e) { return error(e instanceof z.ZodError ? "INVALID_INPUT" : e instanceof Error ? e.message : "COMMAND_REJECTED"); }
}

export function publicMatchState(store: MatchStore) {
  return { simulated: true, policyVersion: policy.version, requests: Object.values(store.requests).map(r => ({ id: r.request.id, elderId: r.request.elderId, revision: r.request.revision, version: r.version, status: r.status, plan: { task: r.request.task, mode: r.request.mode, durationMinutes: r.request.durationMinutes, window: r.request.window }, assignedHelperId: r.assignedHelperId, reservation: r.reservation ? { helperId: r.reservation.helperId, expiresAt: r.reservation.expiresAt } : undefined, invites: r.invites.map(i => ({ helperId: i.helperId, wave: i.wave, status: i.status, revision: i.revision })), actions: r.status === "reserved_pending_elder" ? ["Agree", "Choose someone else", "Cancel", "Extend offer"] : [] })) };
}
export function confirmedAddress(store: MatchStore, inputActor: Actor, requestId: string): string | null {
  const actor = actorSchema.parse(inputActor), r = store.requests[requestId];
  if (actor.role !== "helper" || !r || !["matched", "completed"].includes(r.status) || r.assignedHelperId !== actor.id || !requestApproved(r)) return null;
  return store.privateAddresses[r.request.elderId] ?? null;
}

/** Separate proposal adapter. No helper outreach occurs through this operation. */
export function applySuggestionAction(store: MatchStore, input: unknown, now: number) {
  const parsed = z.object({ actor: actorSchema, proposalId: z.string(), action: z.enum(["deliver", "not_now", "pause", "change"]) }).parse(input);
  z.number().finite().nonnegative().parse(now);
  const prior = store.suggestions[parsed.proposalId];
  const proposal = prior?.proposal ?? suggestCheckins(store.context, now).proposals.find(p => p.id === parsed.proposalId);
  if (!proposal) return { ok: false, code: "PROPOSAL_NOT_AVAILABLE" };
  const authorised = parsed.action === "deliver" ? parsed.actor.role === "system" : parsed.actor.role === "elder" && parsed.actor.id === proposal.elderId;
  if (!authorised) return { ok: false, code: "ACTOR_NOT_AUTHORISED" };
  if (prior && (prior.action === parsed.action || parsed.action === "deliver")) return { ok: true, code: "OK", replayed: true, task: proposal.task, requiresRequestApproval: true };
  store.suggestions[proposal.id] = { proposal, action: parsed.action };
  if (!store.context.proposalHistory.some(p => p.id === proposal.id)) store.context.proposalHistory.push({ id: proposal.id, elderId: proposal.elderId, observationId: proposal.observationId, at: now });
  if (parsed.action === "pause") store.context.elders.find(e => e.id === proposal.elderId)!.suggestionsPaused = true;
  if (parsed.action === "deliver") emit(store, { id: `proposal:${proposal.id}`, type: "proposal", recipientId: proposal.elderId, elderId: proposal.elderId, at: now, text: proposal.text, simulated: true });
  return { ok: true, code: "OK", task: proposal.task, requiresRequestApproval: true };
}
