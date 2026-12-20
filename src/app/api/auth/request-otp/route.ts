import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { normalizePhone } from "@/lib/format";
import { issueOtp } from "@/lib/auth";

export const POST = handler(async (req) => {
  const { phone } = z.object({ phone: z.string().max(30) }).parse(await readJson(req));
  const p = normalizePhone(phone);
  if (!p) throw new HttpError(400, "شماره موبایل معتبر نیست");
  const devCode = await issueOtp(p);
  return { ok: true, phone: p, devCode };
});
