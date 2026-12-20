import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const PATCH = handler(async (req) => {
  const user = await requireUser();
  const { name } = z.object({ name: z.string().trim().min(2, "نام حداقل ۲ حرف باشد").max(60) }).parse(await readJson(req));
  await db().from("users").update({ name }).eq("id", user.id);
  return { ok: true };
});
