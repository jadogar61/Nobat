import { handler } from "@/lib/http";
import { endSession } from "@/lib/auth";

export const POST = handler(async () => {
  await endSession();
  return { ok: true };
});
