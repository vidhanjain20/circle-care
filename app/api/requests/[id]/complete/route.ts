import { getState } from "@/lib/store";
import { error, findRequest, readBody } from "../../../_lib/requests";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { personId } = await readBody(req);
  const request = findRequest((await params).id);
  if (!request) return error("Request not found", 404);
  const accepted = request.invites.some((i) => i.personId === personId && i.status === "accepted");
  if (request.status !== "accepted" || !accepted) return error("Only the person who accepted can mark this done", 409);

  if (request.reachOut && request.welcome !== "yes") return error("Gerald has not said yes to the visit yet", 409);

  const state = getState();
  request.status = "done";
  const person = state.people.find((p) => p.id === personId);
  if (person) person.lastContactAt = Date.now();
  state.log.push(`${personId} marked "${request.title}" done`);
  return Response.json({ request });
}
