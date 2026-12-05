import { getState } from "@/lib/store";
import { createRequest, error, readBody } from "../_lib/requests";

export async function POST(req: Request) {
  const { answer } = await readBody(req);
  if (answer === "company") return createRequest("I'd like some company, a chat please");
  if (answer !== "good") return error("answer must be good or company", 400);
  getState().log.push("Check-in: Gerald is good");
  return Response.json({ ok: true });
}
