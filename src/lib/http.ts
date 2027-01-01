import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type Ctx<P = Record<string, string>> = { params: Promise<P> };

/** پوشش یکسان برای همه‌ی API ها: خطاها به JSON فارسی تبدیل می‌شوند */
export function handler<C = unknown>(fn: (req: NextRequest, ctx: C) => Promise<unknown>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      const out = await fn(req, ctx);
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return NextResponse.json({ error: first?.message && first.message !== "Required" ? first.message : "اطلاعات واردشده معتبر نیست" }, { status: 400 });
      }
      console.error("[api]", e);
      // فقط در حالت آزمایشی (SHOW_DEV_OTP=1) علت واقعی هم نشان داده می‌شود تا عیب‌یابی ممکن باشد
      let detail = "";
      if (process.env.SHOW_DEV_OTP === "1") {
        const o = e as { message?: string; code?: string; details?: string; hint?: string };
        detail = " [" + ([o?.message, o?.code, o?.details, o?.hint].filter(Boolean).join(" | ") || String(e)).slice(0, 300) + "]";
      }
      return NextResponse.json({ error: "خطای داخلی سرور؛ لطفاً دوباره تلاش کنید" + detail }, { status: 500 });
    }
  };
}

export async function readJson<T = unknown>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "بدنه‌ی درخواست معتبر نیست");
  }
}

export const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const appName = () => "نوبت تو";
