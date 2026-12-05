import { nextWave, waveExpired, WAVE_TIMEOUT_MS } from "@/lib/cascade";
import { rank } from "@/lib/match";
import { draftInvite, parseRequest } from "@/lib/parse";
import { getState } from "@/lib/store";
import type { HelpRequest, State } from "@/lib/types";

const DAILY_LIMIT = 5;
const sending = new Set<string>();

export function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" ? body : {};
}

export function findRequest(id: string) {
  return getState().requests.find((r) => r.id === id);
}

function overLimit(state: State) {
  const today = new Date().setHours(0, 0, 0, 0);
  return state.requests.filter((r) => !r.reachOut && r.createdAt >= today).length >= DAILY_LIMIT;
}

function alertCoordinator(state: State, request: HelpRequest) {
  const line = `Nobody left to ask for "${request.title}" (${request.id}): alert family coordinator`;
  if (!state.log.includes(line)) state.log.push(line);
}

/** Asks the next wave, or alerts the coordinator when nobody is left. */
export async function advance(state: State, request: HelpRequest) {
  if (request.status !== "matching" || sending.has(request.id)) return;
  const ids = nextWave(request, Date.now());
  if (ids.length === 0) {
    if (request.invites.every((i) => i.status === "declined")) request.status = "unfilled";
    alertCoordinator(state, request);
    return;
  }
  sending.add(request.id);
  try {
    const wave = Math.max(0, ...request.invites.map((i) => i.wave)) + 1;
    const people = ids.flatMap((id) => state.people.filter((p) => p.id === id));
    // Offered visits use one fixed line: it never says why, and never mentions loneliness.
    const messages = await Promise.all(people.map(async (p) => request.reachOut
      ? `Hi ${p.name}, would you like to pop in on ${state.elder.name}? No request and no obligation, only if you fancy it.`
      : draftInvite(request, p)));
    if (request.status !== "matching") return; // someone said yes while we were writing
    people.forEach((person, n) => {
      request.invites.push({ personId: person.id, wave, message: messages[n], status: "asked" });
      person.lastAskedAt = Date.now();
    });
    state.log.push(`Wave ${wave}: asked ${people.map((p) => p.name).join(", ")}`);
  } finally {
    sending.delete(request.id);
  }
}

export async function expireWaves() {
  const state = getState();
  for (const request of state.requests) {
    if (waveExpired(request, Date.now(), WAVE_TIMEOUT_MS)) await advance(state, request);
  }
}

export async function createRequest(text: unknown) {
  if (typeof text !== "string" || !text.trim() || text.length > 500) return error("text is required (max 500 characters)", 400);
  const state = getState();
  if (overLimit(state)) return error("Daily limit of 5 requests reached", 429);

  const createdAt = Date.now();
  const parsed = await parseRequest(text.trim());
  if (state !== getState()) return error("The demo was reset. Please ask again.", 409);
  if (parsed.needsClarification) return Response.json({ needsClarification: parsed.needsClarification });
  if (overLimit(state)) return error("Daily limit of 5 requests reached", 429);

  const request: HelpRequest = {
    ...parsed,
    id: crypto.randomUUID(),
    originalText: text.trim(),
    createdAt,
    status: "matching",
    candidates: rank(state.people, parsed.kind, createdAt),
    invites: [],
  };
  state.requests.push(request);
  await advance(state, request);
  return Response.json(request, { status: 201 });
}

export async function createReachOut() {
  const state = getState();
  if (state.requests.some((r) => r.status === "matching" || (r.reachOut && r.status === "accepted" && r.welcome !== "no")))
    return error("Finish the current request first", 409);
  const createdAt = Date.now();
  const request: HelpRequest = {
    kind: "visit", title: "A friendly visit", message: "", originalText: "A friendly visit (Gerald did not ask)", reachOut: true,
    id: crypto.randomUUID(), createdAt, status: "matching", candidates: rank(state.people, "visit", createdAt), invites: [],
  };
  state.requests.push(request);
  await advance(state, request);
  return Response.json(request, { status: 201 });
}
