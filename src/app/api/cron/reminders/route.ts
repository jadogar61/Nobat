import { NextRequest, NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";

// برای میزبان‌هایی که فرایند همیشه‌روشن ندارند: هر دقیقه با یک زمان‌بند بیرونی صدا زده شود
// نشانی: /api/cron/reminders?key=CRON_SECRET (یا هدر Authorization: Bearer ...)
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.nextUrl.searchParams.get("key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!secret || given !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ sent: await sendDueReminders() });
}
