import { getState } from "@/lib/store";
import { expireWaves } from "../_lib/requests";

export const dynamic = "force-dynamic";

export async function GET() {
  await expireWaves();
  return Response.json(getState());
}
