// محاسبه‌ی ساعت‌های خالی — تابع خالص (بدون دیتابیس) تا قابل تست باشد.

export const TZ_OFFSET = "+03:30";
const TEHRAN_MS = 3.5 * 3600_000;
const pad = (n: number) => String(n).padStart(2, "0");

export type HourRow = { staff_id: string | null; weekday: number; start_time: string; end_time: string };
export type Busy = { staff_id: string; start: number; end: number };
export type Off = { staff_id: string | null; start: number; end: number };

export type SlotInput = {
  date: string; // YYYY-MM-DD (میلادی)
  durationMin: number;
  stepMin: number;
  leadMin: number;
  nowMs: number;
  staff: { id: string }[];
  hours: HourRow[];
  busy: Busy[];
  timeOff: Off[];
};
export type Slot = { time: string; staffIds: string[] };

/** 0 = شنبه ... 6 = جمعه */
export function iranWeekday(date: string): number {
  const d = new Date(`${date}T12:00:00${TZ_OFFSET}`);
  return (d.getUTCDay() + 1) % 7;
}

export function toMs(date: string, hhmm: string): number {
  return new Date(`${date}T${hhmm.slice(0, 5)}:00${TZ_OFFSET}`).getTime();
}

export function hhmm(ms: number): string {
  const d = new Date(ms + TEHRAN_MS);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function computeSlots(i: SlotInput): Slot[] {
  const wd = iranWeekday(i.date);
  const dur = i.durationMin * 60_000;
  const step = Math.max(5, i.stepMin) * 60_000;
  const byTime = new Map<string, Set<string>>();

  for (const s of i.staff) {
    // اگر پرسنل ساعت اختصاصی دارد همان، وگرنه ساعت کل مجموعه
    const hasOwn = i.hours.some((h) => h.staff_id === s.id);
    const rows = hasOwn
      ? i.hours.filter((h) => h.staff_id === s.id && h.weekday === wd)
      : i.hours.filter((h) => h.staff_id === null && h.weekday === wd);

    for (const r of rows) {
      const ws = toMs(i.date, r.start_time);
      const we = toMs(i.date, r.end_time);
      for (let t = ws; t + dur <= we; t += step) {
        if (t < i.nowMs + i.leadMin * 60_000) continue;
        const end = t + dur;
        if (i.busy.some((b) => b.staff_id === s.id && b.start < end && b.end > t)) continue;
        if (i.timeOff.some((o) => (o.staff_id === null || o.staff_id === s.id) && o.start < end && o.end > t)) continue;
        const key = hhmm(t);
        if (!byTime.has(key)) byTime.set(key, new Set());
        byTime.get(key)!.add(s.id);
      }
    }
  }

  return [...byTime.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([time, ids]) => ({ time, staffIds: [...ids] }));
}
