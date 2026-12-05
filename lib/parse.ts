// STUB. Owner: Veer. Replace with Claude + Zod, keeping a keyword fallback.
import type { Kind, Parsed, Person } from "./types";

export async function parseRequest(text: string): Promise<Parsed> {
  const kind: Kind = /\b(chat|company|call|talk)\b/i.test(text)
    ? "call"
    : /\b(visit|come round|sit with)\b/i.test(text)
      ? "visit"
      : "errand";
  return { kind, title: text.slice(0, 60), message: text };
}

export async function draftInvite(parsed: Parsed, person: Person): Promise<string> {
  return `Hi ${person.name}, Gerald asked: "${parsed.message}" Can you help?`;
}
