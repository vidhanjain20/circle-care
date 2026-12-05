// STARTER. Owner: Maron. Just enough for the API to run; test and extend.
import type { HelpRequest } from "./types";

export const WAVE_TIMEOUT_MS = 60_000;
const WAVE_SIZE = 3;

/** Ids to ask next. An empty list means nobody is left. */
export function nextWave(request: HelpRequest, now: number): string[] {
  void now;
  const asked = new Set(request.invites.map((i) => i.personId));
  return request.candidates
    .filter((c) => c.eligible && !asked.has(c.personId))
    .sort((a, b) => b.score - a.score)
    .slice(0, WAVE_SIZE)
    .map((c) => c.personId);
}

/** First yes wins. People from earlier waves can still answer. */
export function respond(request: HelpRequest, personId: string, answer: "yes" | "no", now: number): { ok: boolean; request: HelpRequest } {
  const invite = request.invites.find((i) => i.personId === personId);
  if (request.status !== "matching" || invite?.status !== "asked") return { ok: false, request };
  const invites = request.invites.map((i) => {
    if (i.personId === personId) return { ...i, status: answer === "yes" ? ("accepted" as const) : ("declined" as const) };
    if (answer === "yes" && i.status === "asked") return { ...i, status: "covered" as const };
    return i;
  });
  const next: HelpRequest = answer === "yes" ? { ...request, invites, status: "accepted", acceptedAt: now } : { ...request, invites };
  return { ok: true, request: next };
}

/** Invites carry no timestamp, so wave N is due N timeouts after the request. */
export function waveExpired(request: HelpRequest, now: number, timeoutMs: number): boolean {
  const wave = Math.max(0, ...request.invites.map((i) => i.wave));
  return wave > 0 && request.status === "matching" && now - request.createdAt >= wave * timeoutMs;
}
