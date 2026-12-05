import { resetState } from "@/lib/store";

export async function POST() {
  return Response.json(resetState());
}
