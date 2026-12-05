import { ELDER_ADDRESS } from "@/lib/address";
import { respond } from "@/lib/cascade";
import { getState } from "@/lib/store";
import { advance, error, findRequest, readBody } from "../../../_lib/requests";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { personId, answer } = await readBody(req);
  if (typeof personId !== "string" || (answer !== "yes" && answer !== "no")) return error("personId and answer (yes or no) are required", 400);
  const request = findRequest((await params).id);
  if (!request) return error("Request not found", 404);

  const result = respond(request, personId, answer, Date.now());
  if (!result.ok) return error("This request is already covered or you were not asked", 409);
  Object.assign(request, result.request);

  const state = getState();
  state.log.push(`${personId} said ${answer}`);
  if (answer === "yes") return Response.json(request.reachOut ? { request } : { request, address: ELDER_ADDRESS });

  const wave = Math.max(...request.invites.map((i) => i.wave));
  if (request.invites.filter((i) => i.wave === wave).every((i) => i.status === "declined")) await advance(state, request);
  return Response.json({ request });
}
