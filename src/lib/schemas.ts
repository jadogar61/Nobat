import { z } from "zod";
import { HttpError } from "./http";
import type { Template } from "@/data/categories";

const field = z.object({
  key: z.string().regex(/^[a-zA-Z0-9_]{1,40}$/, "کلید فیلد فقط حروف انگلیسی، عدد و _ باشد"),
  label: z.string().min(1).max(80),
  type: z.enum(["text", "textarea", "select", "number", "boolean"]),
  options: z.array(z.string().min(1).max(60)).max(30).optional(),
  required: z.boolean().optional(),
  placeholder: z.string().max(120).optional(),
});

/** اعتبارسنجی «قالب شغل» که ادمین ویرایش می‌کند */
export const templateSchema = z.object({
  serviceLabel: z.string().min(1).max(40),
  staffLabel: z.string().min(1).max(40),
  staffMode: z.enum(["none", "optional", "required"]),
  allowAnyStaff: z.boolean(),
  slotStep: z.number().int().min(5).max(240),
  defaultDuration: z.number().int().min(5).max(720),
  leadMinutes: z.number().int().min(0).max(10080),
  maxDaysAhead: z.number().int().min(1).max(365),
  cancelHours: z.number().int().min(0).max(720),
  deposit: z.object({ type: z.enum(["none", "fixed", "percent"]), value: z.number().int().min(0) }),
  serviceFields: z.array(field).max(12),
  bookingFields: z.array(field).max(12),
  suggestedServices: z.array(z.object({ name: z.string().min(1).max(80), duration: z.number().int().min(5).max(720), price: z.number().int().min(0) })).max(30),
  customerNote: z.string().max(300).optional(),
});

/** فقط کلیدهای تعریف‌شده در قالب را نگه می‌دارد (فیلدهای اختصاصی هر خدمت) */
export function cleanAttributes(tpl: Template, attrs: Record<string, unknown> | undefined) {
  const out: Record<string, string | number | boolean> = {};
  for (const f of tpl.serviceFields) {
    const v = attrs?.[f.key];
    if (v === undefined || v === null || v === "") continue;
    if (f.type === "number") {
      const n = Number(v);
      if (Number.isFinite(n)) out[f.key] = n;
    } else if (f.type === "boolean") out[f.key] = Boolean(v);
    else {
      const s = String(v).trim().slice(0, 300);
      if (f.type === "select" && f.options && !f.options.includes(s)) throw new HttpError(400, `«${f.label}» معتبر نیست`);
      out[f.key] = s;
    }
  }
  return out;
}
