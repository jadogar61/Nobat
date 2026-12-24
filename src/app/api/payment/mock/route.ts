import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { finalizePayment } from "@/lib/booking";
import { finalizeSubscription } from "@/lib/subscription";
import { finalizeAdPayment } from "@/lib/ads";
import { finalizeSmsPayment } from "@/lib/sms-credit";

// درگاه آزمایشی: فقط وقتی PAYMENT_MODE=mock باشد کار می‌کند
export const POST = handler(async (req) => {
  if ((process.env.PAYMENT_MODE ?? "mock") !== "mock") throw new HttpError(404, "پیدا نشد");
  const { authority, ok } = z.object({ authority: z.string().startsWith("MOCK"), ok: z.boolean() }).parse(await readJson(req));
  const s = await finalizeSubscription(authority, ok);
  if (s) return { status: s.ok ? "ok" : "failed", id: null, next: `/panel/subscription?status=${s.ok ? "ok" : "failed"}` };
  const sm = await finalizeSmsPayment(authority, ok);
  if (sm) return { status: sm.ok ? "ok" : "failed", id: null, next: `/panel/settings?sms=${sm.ok ? "ok" : "failed"}` };
  const ad = await finalizeAdPayment(authority, ok);
  if (ad) return { status: ad.ok ? "ok" : "failed", id: null, next: `/panel/ads?status=${ad.ok ? "ok" : "failed"}` };
  const r = await finalizePayment(authority, ok);
  return { status: r.ok ? "ok" : (r.reason ?? "failed"), id: r.appointmentId ?? null };
});
