"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import { formatNumber, formatToman, toFaDigits } from "@/lib/format";
import { addDays, dayNum, longDate, midDate, todayISO, weekdayShort } from "@/lib/jalali";
import { iranWeekday } from "@/lib/slots";
import { computeDeposit, resolveRule } from "@/lib/money";
import type { BusinessPublic, ServiceDTO } from "@/types";
import { FieldInput } from "./FieldInput";
import { useToast } from "./Providers";
import { Spinner } from "./ui";

type Slot = { time: string; count: number };
type Draft = { serviceId?: string; staffId?: string; date?: string; time?: string; extra?: Record<string, unknown> };

const draftKey = (slug: string) => `ny_draft_${slug}`;

export function BookingWizard({ business }: { business: BusinessPublic }) {
  const router = useRouter();
  const toast = useToast();
  const tpl = business.category.template;

  const [serviceId, setServiceId] = useState<string>("");
  const [staffId, setStaffId] = useState<string>("");
  const [date, setDate] = useState<string>("");
  const [time, setTime] = useState<string>("");
  const [extra, setExtra] = useState<Record<string, unknown>>({});
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const stepDate = useRef<HTMLDivElement>(null);
  const stepInfo = useRef<HTMLDivElement>(null);

  const service: ServiceDTO | undefined = business.services.find((s) => s.id === serviceId);

  // پرسنل مجاز برای خدمت انتخاب‌شده
  const staffList = useMemo(() => {
    if (!service) return [];
    const linked = business.staff.filter((s) => s.serviceIds.includes(service.id));
    return linked.length ? linked : business.staff;
  }, [business.staff, service]);

  const needsStaffStep = !!service && tpl.staffMode !== "none" && staffList.length > 1;
  const effectiveStaff = !service ? "" : needsStaffStep ? staffId : tpl.staffMode === "none" || staffList.length <= 1 ? "any" : staffId;

  // ───── بازیابی پیش‌نویس بعد از ورود ─────
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey(business.slug));
      if (!raw) return;
      sessionStorage.removeItem(draftKey(business.slug));
      const d = JSON.parse(raw) as Draft;
      if (d.serviceId && business.services.some((s) => s.id === d.serviceId)) {
        setServiceId(d.serviceId);
        setStaffId(d.staffId ?? "");
        setDate(d.date ?? "");
        setTime(d.time ?? "");
        setExtra(d.extra ?? {});
      }
    } catch {}
  }, [business.slug, business.services]);

  // اگر فقط یک خدمت هست، خودکار انتخاب شود
  useEffect(() => {
    if (!serviceId && business.services.length === 1) setServiceId(business.services[0].id);
  }, [business.services, serviceId]);

  // ───── روزها ─────
  const days = useMemo(() => {
    const today = todayISO();
    const openDays = new Set(business.hours.map((h) => h.weekday));
    const n = Math.min(tpl.maxDaysAhead, 30);
    return Array.from({ length: n + 1 }, (_, i) => {
      const d = addDays(today, i);
      return { d, closed: openDays.size > 0 && !openDays.has(iranWeekday(d)) };
    });
  }, [business.hours, tpl.maxDaysAhead]);

  // ───── ساعت‌های خالی ─────
  useEffect(() => {
    if (!serviceId || !date || !effectiveStaff) {
      setSlots(null);
      return;
    }
    let alive = true;
    setSlotsLoading(true);
    api<{ slots: Slot[] }>(`/api/businesses/${business.slug}/slots?serviceId=${serviceId}&date=${date}&staffId=${effectiveStaff}`)
      .then((r) => {
        if (!alive) return;
        setSlots(r.slots);
        setTime((t) => (r.slots.some((s) => s.time === t) ? t : ""));
      })
      .catch((e: Error) => {
        if (alive) {
          setSlots([]);
          toast.error(e.message);
        }
      })
      .finally(() => alive && setSlotsLoading(false));
    return () => {
      alive = false;
    };
  }, [business.slug, serviceId, date, effectiveStaff, toast, refresh]);

  const deposit = service ? computeDeposit(service.price, resolveRule(business, service)) : 0;
  const missingRequired = tpl.bookingFields.find((f) => f.required && (extra[f.key] === undefined || extra[f.key] === ""));
  const ready = !!service && !!effectiveStaff && !!date && !!time && !missingRequired;

  const scrollTo = (r: React.RefObject<HTMLDivElement | null>) => setTimeout(() => r.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);

  async function submit() {
    if (!ready || !service) return;
    setBusy(true);
    try {
      const res = await api<{ appointmentId: string; status: string; paymentUrl: string | null }>("/api/appointments", {
        method: "POST",
        json: { slug: business.slug, serviceId, staffId: effectiveStaff, date, time, extra },
      });
      if (res.paymentUrl) window.location.href = res.paymentUrl;
      else router.push(`/pay/result?status=ok&id=${res.appointmentId}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        try {
          sessionStorage.setItem(draftKey(business.slug), JSON.stringify({ serviceId, staffId, date, time, extra } satisfies Draft));
        } catch {}
        router.push(`/login?next=${encodeURIComponent(`/b/${business.slug}`)}`);
        return;
      }
      toast.error((e as Error).message);
      if (e instanceof ApiError && e.status === 409) {
        setTime("");
        setRefresh((r) => r + 1); // بارگذاری دوباره‌ی ساعت‌ها
      }
      setBusy(false);
    }
  }

  const cta = deposit > 0 ? `پرداخت ${formatToman(deposit)} و تایید نوبت` : "ثبت نوبت";
  const staffName = effectiveStaff === "any" ? (staffList.length > 1 && tpl.staffMode !== "none" ? "اولین فرد آزاد" : staffList[0]?.name) : business.staff.find((s) => s.id === effectiveStaff)?.name;

  return (
    <div className="biz-layout">
      <div className="stack" style={{ gap: 20 }}>
        {/* ───── ۱. خدمت ───── */}
        <section className="card" aria-labelledby="s-service">
          <h3 id="s-service">{tpl.serviceLabel} را انتخاب کنید</h3>
          <div className="stack" style={{ gap: 8, marginTop: 12 }}>
            {business.services.length === 0 && <p className="mute">این مجموعه هنوز خدمتی ثبت نکرده است.</p>}
            {business.services.map((s) => (
              <button
                key={s.id}
                className="opt"
                aria-pressed={serviceId === s.id}
                onClick={() => {
                  setServiceId(s.id);
                  setStaffId("");
                  setTime("");
                  scrollTo(stepDate);
                }}
              >
                <span className="grow">
                  <b>{s.name}</b>
                  <span className="meta" style={{ display: "block" }}>
                    {toFaDigits(s.duration_min)} دقیقه{s.description ? ` — ${s.description}` : ""}
                  </span>
                </span>
                <span className="price num">{s.price > 0 ? formatNumber(s.price) : "رایگان"}</span>
                {s.price > 0 && <span className="meta">تومان</span>}
              </button>
            ))}
          </div>
        </section>

        {/* ───── ۲. پرسنل ───── */}
        {needsStaffStep && (
          <section className="card" aria-labelledby="s-staff">
            <h3 id="s-staff">{tpl.staffLabel} را انتخاب کنید</h3>
            <div className="stack" style={{ gap: 8, marginTop: 12 }}>
              {tpl.allowAnyStaff && tpl.staffMode === "optional" && (
                <button className="opt" aria-pressed={staffId === "any"} onClick={() => { setStaffId("any"); setTime(""); scrollTo(stepDate); }}>
                  <span style={{ fontSize: 22 }} aria-hidden>🎲</span>
                  <span className="grow">
                    <b>هر کدام که زودتر خالی است</b>
                    <span className="meta" style={{ display: "block" }}>بیشترین ساعت‌های آزاد را می‌بینید</span>
                  </span>
                </button>
              )}
              {staffList.map((s) => (
                <button key={s.id} className="opt" aria-pressed={staffId === s.id} onClick={() => { setStaffId(s.id); setTime(""); scrollTo(stepDate); }}>
                  <span className="cat-ico" style={{ ["--h" as string]: business.category.hue }} aria-hidden>
                    {s.name.slice(0, 1)}
                  </span>
                  <span className="grow">
                    <b>{s.name}</b>
                    {s.title && <span className="meta" style={{ display: "block" }}>{s.title}</span>}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ───── ۳. روز و ساعت ───── */}
        {service && effectiveStaff && (
          <section className="card" aria-labelledby="s-date" ref={stepDate}>
            <h3 id="s-date">روز و ساعت</h3>
            <div className="days" style={{ marginTop: 12 }} role="group" aria-label="انتخاب روز">
              {days.map(({ d, closed }) => (
                <button
                  key={d}
                  className="day"
                  disabled={closed}
                  aria-pressed={date === d}
                  aria-label={longDate(d)}
                  onClick={() => {
                    setDate(d);
                    setTime("");
                  }}
                >
                  <small>{weekdayShort(d)}</small>
                  <b>{dayNum(d)}</b>
                  <small>{midDate(d).split(" ")[1]}</small>
                </button>
              ))}
            </div>

            {date && (
              <div style={{ marginTop: 10 }}>
                {slotsLoading ? (
                  <div className="row" style={{ justifyContent: "center", padding: 20 }}>
                    <Spinner />
                  </div>
                ) : slots && slots.length > 0 ? (
                  <div className="slots" role="group" aria-label="ساعت‌های خالی">
                    {slots.map((s) => (
                      <button
                        key={s.time}
                        className="slot num"
                        aria-pressed={time === s.time}
                        onClick={() => {
                          setTime(s.time);
                          scrollTo(stepInfo);
                        }}
                      >
                        {toFaDigits(s.time)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="notice">برای این روز ساعت خالی نداریم. روز دیگری را امتحان کنید.</p>
                )}
              </div>
            )}
            {!date && <p className="hint" style={{ marginTop: 4 }}>یک روز انتخاب کنید تا ساعت‌های خالی نمایش داده شود.</p>}
          </section>
        )}

        {/* ───── ۴. اطلاعات تکمیلی طبق قالب شغل ───── */}
        {time && tpl.bookingFields.length > 0 && (
          <section className="card" aria-labelledby="s-info" ref={stepInfo}>
            <h3 id="s-info">اطلاعات تکمیلی</h3>
            <div className="stack" style={{ marginTop: 12 }}>
              {tpl.bookingFields.map((f) => (
                <FieldInput key={f.key} field={f} value={extra[f.key]} onChange={(v) => setExtra((x) => ({ ...x, [f.key]: v }))} />
              ))}
              {tpl.customerNote && <p className="notice info">{tpl.customerNote}</p>}
            </div>
          </section>
        )}
      </div>

      {/* ───── بلیت نوبت (خلاصه‌ی زنده) ───── */}
      <aside className="sticky" aria-label="خلاصه‌ی نوبت">
        <div className="ticket" style={{ ["--tone" as string]: `hsl(${business.category.hue} 60% 48%)` }}>
          <div className="accent" />
          <div className="row" style={{ marginTop: 6 }}>
            <span className="cat-ico" style={{ ["--h" as string]: business.category.hue }} aria-hidden>
              {business.category.icon}
            </span>
            <div className="grow">
              <b>{business.name}</b>
              <div className="mute" style={{ fontSize: 13 }}>{business.category.name}</div>
            </div>
          </div>
          <div className="cut" />
          <dl className="kv" style={{ margin: 0 }}>
            <div><dt>{tpl.serviceLabel}</dt><dd>{service?.name ?? "—"}</dd></div>
            {service && <div><dt>{tpl.staffLabel}</dt><dd>{staffName ?? "—"}</dd></div>}
            <div><dt>روز</dt><dd>{date ? longDate(date) : "—"}</dd></div>
            <div><dt>ساعت</dt><dd className="num">{time ? toFaDigits(time) : "—"}</dd></div>
          </dl>
          <div className="cut" />
          <dl className="kv" style={{ margin: 0 }}>
            <div><dt>هزینه‌ی خدمت</dt><dd className="num">{service ? (service.price > 0 ? formatToman(service.price) : "رایگان") : "—"}</dd></div>
            <div><dt>بیعانه‌ی امروز</dt><dd className="price num">{service ? (deposit > 0 ? formatToman(deposit) : "ندارد") : "—"}</dd></div>
            {service && deposit > 0 && service.price > deposit && (
              <div><dt>پرداخت در محل</dt><dd className="num">{formatToman(service.price - deposit)}</dd></div>
            )}
          </dl>
          <div className="only-desktop" style={{ marginTop: 18 }}>
            <button className="btn lg block" disabled={!ready || busy} onClick={submit}>
              {busy ? <Spinner /> : cta}
            </button>
            {deposit > 0 && <p className="hint" style={{ marginTop: 8 }}>تا ۱۰ دقیقه فرصت پرداخت دارید؛ بعد از آن ساعت دوباره آزاد می‌شود.</p>}
          </div>
        </div>
        {business.cancel_hours > 0 && deposit > 0 && (
          <p className="hint" style={{ marginTop: 10, paddingInline: 8 }}>
            {business.refund_policy === "refund"
              ? `لغو تا ${toFaDigits(business.cancel_hours)} ساعت قبل از نوبت: بیعانه برمی‌گردد.`
              : "بیعانه در صورت لغو بازگردانده نمی‌شود."}
          </p>
        )}
      </aside>

      <div className="mobile-bar only-mobile">
        <button className="btn lg block" disabled={!ready || busy} onClick={submit}>
          {busy ? <Spinner /> : ready ? cta : missingRequired ? `«${missingRequired.label}» را کامل کنید` : "ابتدا روز و ساعت را انتخاب کنید"}
        </button>
      </div>
    </div>
  );
}
