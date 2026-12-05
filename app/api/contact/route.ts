import { getState } from "@/lib/store";
import { error, readBody } from "../_lib/requests";

export async function POST(req: Request) {
  const { personId } = await readBody(req);
  const state = getState();
  const person = state.people.find((p) => p.id === personId);
  if (!person) return error("Person not found", 404);
  person.lastContactAt = Date.now();
  state.log.push(`${person.name} said hello`);
  return Response.json({ ok: true });
}
