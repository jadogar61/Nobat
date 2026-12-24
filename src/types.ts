import type { Template } from "@/data/categories";

export type DepositType = "none" | "fixed" | "percent";

export type CategoryDTO = {
  id: string;
  slug: string;
  name: string;
  icon: string;
  hue: number;
  group_name: string;
  template: Template;
  count?: number;
};

export type ServiceDTO = {
  id: string;
  name: string;
  description: string | null;
  duration_min: number;
  price: number;
  deposit_type: DepositType | null;
  deposit_value: number;
  attributes: Record<string, unknown>;
  is_active?: boolean;
  sort?: number;
};

export type StaffDTO = {
  id: string;
  name: string;
  title: string | null;
  serviceIds: string[];
  is_active?: boolean;
};

export type HourDTO = { staff_id?: string | null; weekday: number; start_time: string; end_time: string };

export type BusinessCard = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  city: string | null;
  address: string | null;
  cover_url: string | null;
  logo_url: string | null;
  category: Pick<CategoryDTO, "id" | "slug" | "name" | "icon" | "hue">;
  fromPrice: number | null;
  rating_avg?: number;
  rating_count?: number;
};

export type BusinessPublic = Omit<BusinessCard, "category" | "fromPrice"> & {
  phone: string | null;
  lat: number | null;
  lng: number | null;
  photos: { url: string }[] | null;
  deposit_type: DepositType;
  deposit_value: number;
  cancel_hours: number;
  refund_policy: "refund" | "forfeit";
  category: CategoryDTO;
  services: ServiceDTO[];
  staff: StaffDTO[];
  hours: HourDTO[];
  portfolio: { id: string; image_url: string; caption: string | null }[];
};

export type AppointmentStatus = "pending_payment" | "confirmed" | "cancelled" | "completed" | "no_show" | "expired";

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pending_payment: "در انتظار پرداخت",
  confirmed: "تایید شده",
  cancelled: "لغو شده",
  completed: "انجام شد",
  no_show: "مراجعه نکرد",
  expired: "منقضی شد",
};

export const STATUS_TONE: Record<AppointmentStatus, "ok" | "warn" | "bad" | "mute" | "info"> = {
  pending_payment: "warn",
  confirmed: "ok",
  cancelled: "bad",
  completed: "info",
  no_show: "bad",
  expired: "mute",
};

export type AppointmentDTO = {
  id: string;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
  price: number;
  deposit_amount: number;
  extra: Record<string, unknown>;
  business: { name: string; slug: string; phone: string | null; address: string | null; cancel_hours: number; refund_policy: "refund" | "forfeit" };
  service: { name: string };
  staff: { name: string };
  customer?: { name: string | null; phone: string };
  payment?: { status: string; amount_toman: number; refund_amount: number } | null;
};
