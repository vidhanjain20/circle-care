import { error, findRequest, readBody } from "../../../_lib/requests";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { text } = await readBody(req);
  const request = findRequest((await params).id);
  if (!request) return error("Request not found", 404);
  if (typeof text !== "string" || !text.trim() || text.length > 200) return error("text is required (max 200 characters)", 400);
  if (request.status !== "done") return error("You can say thank you once it is done", 409);
  request.thankYou = text.trim();
  return Response.json({ request });
}
