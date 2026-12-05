import { createRequest, readBody } from "../_lib/requests";

export async function POST(req: Request) {
  return createRequest((await readBody(req)).text);
}
