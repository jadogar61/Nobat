import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { finalizePayment } from "@/lib/booking";

// درگاه آزمایشی: فقط وقتی PAYMENT_MODE=mock باشد کار می‌کند
export const POST = handler(async (req) => {
  if ((process.env.PAYMENT_MODE ?? "mock") !== "mock") throw new HttpError(404, "پیدا نشد");
  const { authority, ok } = z.object({ authority: z.string().startsWith("MOCK"), ok: z.boolean() }).parse(await readJson(req));
  const r = await finalizePayment(authority, ok);
  return { status: r.ok ? "ok" : (r.reason ?? "failed"), id: r.appointmentId ?? null };
});
