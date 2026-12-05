import { contextSchema, requestSchema, type Context, type SupportRequest, type Task } from "./contracts";

/** Every person, observation, and verification here is synthetic. Team seed is unchanged. */
export const DEMO_NOW = Date.UTC(2026, 11, 5, 12);
const minute = 60_000;
const ordinary: Task[] = ["conversation", "doorstep_errand", "social_visit"];
export function demoContext(): Context {
  const helpers = [
    { id: "priya", name: "Priya", tasks: ordinary, interests: ["reading"], maxKm: 25 },
    { id: "nikki", name: "Nikki", tasks: [...ordinary, "meal_preparation"], interests: ["cooking"], maxKm: 5 },
    { id: "sam", name: "Sam", tasks: ordinary, interests: ["gardening", "walking"], maxKm: 5 },
    { id: "ade", name: "Ade", tasks: ordinary, interests: [], maxKm: 2 },
    { id: "jo", name: "Jo", tasks: [...ordinary, "bathing", "dressing", "therapy_consultation", "self_device_support"], interests: ["reading"], maxKm: 5 },
    { id: "lee", name: "Lee", tasks: ordinary, maxKm: 2 },
  ].map(h => ({ ...h, languages: ["English"], modes: ["phone", "video", "in_person"], availability: [{ start: DEMO_NOW - 3_600_000, end: DEMO_NOW + 12 * 3_600_000 }], evidence: h.id === "nikki" ? [{ task: "meal_preparation", verified: true, simulated: true, expiresAt: DEMO_NOW + 86_400_000 }] : h.id === "jo" ? ["bathing", "dressing", "therapy_consultation", "self_device_support"].map(task => ({ task, verified: true, simulated: true, professional: true, expiresAt: DEMO_NOW + 86_400_000 })) : [] }));
  return contextSchema.parse({
    elders: [{ id: "gerald", name: "Gerald", languages: ["English"], interests: ["gardening", "walking"], modes: ["phone", "video", "in_person"] }, { id: "rose", name: "Rose", languages: ["English"], modes: ["phone", "in_person"] }],
    helpers,
    relationships: helpers.map((h, i) => ({ elderId: "gerald", helperId: h.id, type: i === 0 ? "family" : i === 1 ? "neighbour" : i === 2 ? "friend" : "community", approved: true, coordinator: i === 0, shareUpdates: i === 0, permissions: h.tasks, homeVisitAllowed: h.id !== "lee", distanceKm: [262, 0.1, 3, 1, 1.5, 1.8][i], travel: { minutes: [180, 5, 15, 10, 10, 10][i], recordedAt: DEMO_NOW } })).concat([{ elderId: "rose", helperId: "nikki", type: "neighbour", approved: true, coordinator: false, shareUpdates: false, permissions: ["conversation"], homeVisitAllowed: false, distanceKm: 1, travel: { minutes: 10, recordedAt: DEMO_NOW } }]),
    interactions: [{ id: "contact", elderId: "gerald", helperId: "sam", type: "confirmed_contact", at: DEMO_NOW - 4 * 86_400_000 }],
    observations: [{ id: "meal-observation", elderId: "gerald", type: "meal_support_prompt", source: "mock_wearable", interval: { start: DEMO_NOW - 3_600_000, end: DEMO_NOW - minute }, recordedAt: DEMO_NOW - minute, expiresAt: DEMO_NOW + 3_600_000, coverage: 0.9, sourcePermission: true, simulated: true }],
    bookings: [], notifications: [], proposalHistory: [],
  });
}
export function demoRequest(patch: Partial<SupportRequest> = {}): SupportRequest {
  return requestSchema.parse({ id: "meal", elderId: "gerald", revision: 1, source: "manual", task: "meal_preparation", mode: "in_person", window: { start: DEMO_NOW + 30 * minute, end: DEMO_NOW + 60 * minute }, durationMinutes: 30, expiresAt: DEMO_NOW + 10 * minute, description: "Help preparing lunch", ...patch });
}
