import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/lib/http";
import { finalizePayment } from "@/lib/booking";
import { finalizeSubscription } from "@/lib/subscription";
import { finalizeAdPayment } from "@/lib/ads";
import { finalizeSmsPayment } from "@/lib/sms-credit";

export const dynamic = "force-dynamic";

// زرین‌پال کاربر را با ?Authority=...&Status=OK|NOK به اینجا برمی‌گرداند
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const authority = sp.get("Authority") ?? "";
  const ok = sp.get("Status") === "OK";
  const url = new URL("/pay/result", appUrl());
  try {
    const s = await finalizeSubscription(authority, ok);
    if (s) {
      const back = new URL("/panel/subscription", appUrl());
      back.searchParams.set("status", s.ok ? "ok" : "failed");
      return NextResponse.redirect(back);
    }
    const sm = await finalizeSmsPayment(authority, ok);
    if (sm) {
      const back = new URL("/panel/settings", appUrl());
      back.searchParams.set("sms", sm.ok ? "ok" : "failed");
      return NextResponse.redirect(back);
    }
    const ad = await finalizeAdPayment(authority, ok);
    if (ad) {
      const back = new URL("/panel/ads", appUrl());
      back.searchParams.set("status", ad.ok ? "ok" : "failed");
      return NextResponse.redirect(back);
    }
    const r = await finalizePayment(authority, ok);
    url.searchParams.set("status", r.ok ? "ok" : (r.reason ?? "failed"));
    if (r.appointmentId) url.searchParams.set("id", r.appointmentId);
  } catch (e) {
    console.error("[payment callback]", e);
    url.searchParams.set("status", "error");
  }
  return NextResponse.redirect(url);
}
