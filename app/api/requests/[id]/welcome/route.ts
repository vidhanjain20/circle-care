import { getState } from "@/lib/store";
import { error, findRequest, readBody } from "../../../_lib/requests";

/** Gerald's own answer to an offered visit. Nobody is given the address until it is yes. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { answer } = await readBody(req);
  if (answer !== "yes" && answer !== "no") return error("answer must be yes or no", 400);
  const request = findRequest((await params).id);
  if (!request) return error("Request not found", 404);
  if (!request.reachOut || request.status !== "accepted" || request.welcome) return error("There is no offer waiting", 409);

  request.welcome = answer;
  if (answer === "no") request.status = "done";
  getState().log.push(answer === "yes" ? "Gerald said yes to the visit" : "Gerald said not today to the visit");
  return Response.json({ request });
}
