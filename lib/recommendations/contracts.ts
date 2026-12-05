import { z } from "zod";

/** Demo policy values are planning settings, not validated care indicators. */
export const policy = {
  version: "circle-v2-demo-1", waveSize: 3, wideningMs: 60_000, reservationMs: 120_000,
  defaultBudgetMinutes: 120, concurrentTasks: 1, invitationsPerDay: 5, remindersPerDay: 2,
  pairReminderHours: { 1: 24, 2: 48, 3: 168 }, proposalGapMs: 48 * 3_600_000,
  quietStart: 20, quietEnd: 8, timezone: "Europe/London", contactDays: 3,
  coverageTarget: 3, dependenceShare: 0.6, dependenceMinTasks: 5,
  travelFreshMs: 24 * 3_600_000, monitoringCoverage: 0.8, rotationHours: 72,
  requestWeights: { travelFit: 0.4, mutualPreferenceFit: 0.3, requestRotation: 0.2, spareCapacity: 0.1 },
  companionWeights: { interestOverlap: 0.5, communicationFit: 0.25, mutualFeedback: 0.15, requestRotation: 0.1 },
} as const;

export const taskSchema = z.enum(["conversation", "doorstep_errand", "social_visit", "meal_preparation", "self_device_support", "bathing", "dressing", "therapy_consultation"]);
export const modeSchema = z.enum(["phone", "video", "in_person"]);
export type Task = z.infer<typeof taskSchema>;
export type Mode = z.infer<typeof modeSchema>;
const time = z.number().finite().nonnegative();
const id = z.string().min(1).max(100);
export const windowSchema = z.object({ start: time, end: time }).refine(w => w.end > w.start, "Time window must end after it starts");
export type TimeWindow = z.infer<typeof windowSchema>;

export const catalogue: Record<Task, { modes: Mode[]; capability: boolean; professional?: boolean; home: boolean; maxKm: number; maxMinutes: number }> = {
  conversation: { modes: ["phone", "video"], capability: false, home: false, maxKm: 25, maxMinutes: 60 },
  doorstep_errand: { modes: ["in_person"], capability: false, home: false, maxKm: 25, maxMinutes: 60 },
  social_visit: { modes: ["in_person"], capability: false, home: true, maxKm: 25, maxMinutes: 60 },
  meal_preparation: { modes: ["in_person"], capability: true, home: true, maxKm: 25, maxMinutes: 60 },
  self_device_support: { modes: ["in_person"], capability: true, home: true, maxKm: 25, maxMinutes: 60 },
  bathing: { modes: ["in_person"], capability: true, home: true, maxKm: 25, maxMinutes: 60 },
  dressing: { modes: ["in_person"], capability: true, home: true, maxKm: 25, maxMinutes: 60 },
  therapy_consultation: { modes: ["phone", "video", "in_person"], capability: true, professional: true, home: true, maxKm: 25, maxMinutes: 60 },
};

const preferences = z.object({ tasks: z.array(taskSchema).optional(), modes: z.array(modeSchema).optional(), activities: z.array(z.string()).optional(), avoidedActivities: z.array(z.string()).default([]) }).default({ avoidedActivities: [] });
const notificationSettings = z.object({ enabled: z.boolean().default(true), timezone: z.string().refine(value => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } }).default(policy.timezone), invitationsPerDay: z.number().int().nonnegative().optional(), remindersPerDay: z.number().int().nonnegative().optional(), pairReminderHours: z.number().nonnegative().optional(), quietStart: z.number().int().min(0).max(23).optional(), quietEnd: z.number().int().min(0).max(23).optional() }).default({ enabled: true, timezone: policy.timezone });
export const elderSchema = z.object({ id, name: z.string(), interests: z.array(z.string()).optional(), languages: z.array(z.string()), modes: z.array(modeSchema), essentialLanguage: z.string().optional(), preferences, excludedHelpers: z.array(id).default([]), maxKm: z.number().nonnegative().default(25), maxTravelMinutes: z.number().nonnegative().default(60), notifications: notificationSettings, suggestionsPaused: z.boolean().default(false), companyRequestedAt: time.optional(), scheduledCheckinAt: time.optional() });
export const helperSchema = z.object({ id, name: z.string(), tasks: z.array(taskSchema), modes: z.array(modeSchema), languages: z.array(z.string()), interests: z.array(z.string()).optional(), preferences, availability: z.array(windowSchema), maxKm: z.number().finite().nonnegative(), maxTravelMinutes: z.number().finite().nonnegative().default(60), dailyBudgetMinutes: z.number().positive().default(policy.defaultBudgetMinutes), notifications: notificationSettings, evidence: z.array(z.object({ task: taskSchema, verified: z.boolean(), simulated: z.literal(true), expiresAt: time, professional: z.boolean().optional() })).default([]) });
export const relationshipSchema = z.object({ elderId: id, helperId: id, type: z.enum(["family", "friend", "neighbour", "community"]), approved: z.boolean(), blocked: z.boolean().default(false), designated: z.boolean().default(false), coordinator: z.boolean().default(false), shareUpdates: z.boolean().default(false), permissions: z.array(taskSchema), homeVisitAllowed: z.boolean().optional(), distanceKm: z.number().finite().nonnegative().optional(), travel: z.object({ minutes: z.number().finite().nonnegative(), recordedAt: time }).optional(), helperTravelAllowanceMinutes: z.number().finite().nonnegative().optional() });
export const requestSchema = z.object({ id, elderId: id, revision: z.number().int().positive(), source: z.enum(["manual", "voice", "monitoring", "checkin"]), task: taskSchema, mode: modeSchema, window: windowSchema, durationMinutes: z.number().finite().positive(), expiresAt: time, description: z.string().min(1).max(500), activity: z.string().optional() }).refine(r => r.durationMinutes * 60_000 <= r.window.end - r.window.start, "Support duration exceeds window");
export const interactionSchema = z.object({ id, elderId: id, helperId: id.optional(), requestId: id.optional(), type: z.enum(["confirmed_contact", "completed", "feedback"]), at: time, actor: z.enum(["elder", "helper"]).optional(), meetAgain: z.enum(["yes", "no", "unknown"]).optional(), activity: z.string().optional() });
export const observationSchema = z.object({ id, elderId: id, type: z.enum(["meal_support_prompt", "activity_checkin"]), source: z.enum(["mock_camera", "mock_wearable"]), interval: windowSchema, recordedAt: time, expiresAt: time, coverage: z.number().min(0).max(1), sourcePermission: z.boolean(), simulated: z.literal(true) });
export const bookingSchema = z.object({ requestId: id, elderId: id, helperId: id, start: time, end: time, minutes: z.number().positive(), status: z.enum(["reserved", "matched", "completed"]), holdUntil: time.optional() }).refine(b => b.end > b.start, "Booking must end after it starts");
export const notificationSchema = z.object({ id, type: z.enum(["invitation", "reminder", "coordinator", "proposal"]), recipientId: id, elderId: id, at: time, requestId: id.optional(), revision: z.number().int().positive().optional(), transition: z.string().optional() });
export const contextSchema = z.object({ elders: z.array(elderSchema), helpers: z.array(helperSchema), relationships: z.array(relationshipSchema), interactions: z.array(interactionSchema), observations: z.array(observationSchema), bookings: z.array(bookingSchema), notifications: z.array(notificationSchema), proposalHistory: z.array(z.object({ id, elderId: id, at: time, observationId: id.optional() })) }).superRefine((ctx, issue) => {
  for (const [name, keys] of [["elders", ctx.elders.map(p => p.id)], ["helpers", ctx.helpers.map(p => p.id)], ["relationships", ctx.relationships.map(r => `${r.elderId}:${r.helperId}`)], ["observations", ctx.observations.map(o => o.id)], ["interactions", ctx.interactions.map(i => i.id)], ["notifications", ctx.notifications.map(n => n.id)]] as const) {
    if (new Set(keys).size !== keys.length) issue.addIssue({ code: "custom", message: `Duplicate ${name}` });
  }
});
export type Context = z.infer<typeof contextSchema>;
export type SupportRequest = z.infer<typeof requestSchema>;
export type Helper = z.infer<typeof helperSchema>;
export type Elder = z.infer<typeof elderSchema>;
export type Relationship = z.infer<typeof relationshipSchema>;
export type Interaction = z.infer<typeof interactionSchema>;
export type Notification = z.infer<typeof notificationSchema>;
export type Reason = { code: string; text: string };
export type RecommendationCandidate = { helperId: string; eligible: boolean; eligibility: "eligible" | "excluded" | "review_required" | "unknown"; structural: boolean; available: boolean; tier: 1 | 2 | 3; score: number; components: Record<string, number>; reasons: Reason[]; missingInformation: string[]; invitationReady: boolean; activities: string[]; lastInvitationAt: number | null; travelMinutes: number | null };
export type Recommendation = { mode: "request" | "companionship"; evaluatedAt: number; policyVersion: string; requestId: string; candidates: RecommendationCandidate[] };

/** Synthetic interpretation adapter. It cannot grant capabilities or permissions. */
export function interpretSupport(input: unknown): { outcome: "confirm" | "needs_clarification" | "out_of_scope"; tasks: Task[]; question?: string } {
  const { text } = z.object({ text: z.string().min(1).max(500) }).parse(input);
  if (/\b(emergency|ambulance|medication|injection|clinical procedure)\b/i.test(text)) return { outcome: "out_of_scope", tasks: [] };
  const tasks: Task[] = [];
  if (/\b(lunch|meal|cook|food preparation)\b/i.test(text)) tasks.push("meal_preparation");
  if (/\b(bath|bathe|bathing)\b/i.test(text)) tasks.push("bathing");
  if (/\b(dress|dressing)\b/i.test(text)) tasks.push("dressing");
  if (/\b(milk|errand|groceries)\b/i.test(text)) tasks.push("doorstep_errand");
  if (/\b(chat|call|company)\b/i.test(text)) tasks.push("conversation");
  if (/\b(visit|gardening|walking)\b/i.test(text)) tasks.push("social_visit");
  if (!tasks.length) return { outcome: "needs_clarification", tasks, question: "What support would you like?" };
  return { outcome: "confirm", tasks };
}
