import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/lib/http";
import { finalizePayment } from "@/lib/booking";
import { finalizeSubscription } from "@/lib/subscription";
import { finalizeAdPayment } from "@/lib/ads";
import { finalizeSmsPayment } from "@/lib/sms-credit";
import { setBitpayTrans } from "@/lib/gateway";

export const dynamic = "force-dynamic";

// زرین‌پال کاربر را با ?Authority=...&Status=OK|NOK برمی‌گرداند؛ بیت‌پی با trans_id و id_get (GET یا POST)
export async function GET(req: NextRequest) {
  return handle(req.nextUrl.searchParams);
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const sp = new URLSearchParams();
  form?.forEach((v, k) => typeof v === "string" && sp.set(k, v));
  req.nextUrl.searchParams.forEach((v, k) => sp.set(k, v));
  const res = await handle(sp);
  return NextResponse.redirect(res.headers.get("location") ?? appUrl(), 303);
}

async function handle(sp: URLSearchParams) {
  let authority = sp.get("Authority") ?? "";
  let ok = sp.get("Status") === "OK";
  const idGet = sp.get("id_get");
  const transId = sp.get("trans_id");
  if (idGet) {
    authority = idGet;
    ok = Number(transId) > 0;
    if (ok && transId) setBitpayTrans(idGet, transId);
  }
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
