import { ELDER_ADDRESS } from "@/lib/address";
import { error, findRequest, readBody } from "../../../_lib/requests";

/** For an offered visit: the address, only to the person who offered, only after Gerald says yes. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { personId } = await readBody(req);
  const request = findRequest((await params).id);
  if (!request) return error("Request not found", 404);
  const offered = request.invites.some((i) => i.personId === personId && i.status === "accepted");
  if (!request.reachOut || request.welcome !== "yes" || !offered) return error("The address is not shared yet", 403);
  return Response.json({ address: ELDER_ADDRESS });
}
