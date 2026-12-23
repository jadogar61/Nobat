import { redirect } from "next/navigation";
import { Shell, type NavItem } from "@/components/Shell";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { getSubSettings, isActive } from "@/lib/subscription";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "پنل مجموعه", template: "%s | پنل مجموعه" } };

const ITEMS: NavItem[] = [
  { href: "/panel", label: "داشبورد", icon: "📊", exact: true },
  { href: "/panel/appointments", label: "نوبت‌ها", icon: "🗓️" },
  { href: "/panel/services", label: "خدمات", icon: "🧾" },
  { href: "/panel/staff", label: "پرسنل", icon: "👥" },
  { href: "/panel/hours", label: "ساعت کاری", icon: "⏰" },
  { href: "/panel/portfolio", label: "نمونه‌کار", icon: "🖼️" },
  { href: "/panel/ads", label: "تبلیغات", icon: "📣" },
  { href: "/panel/subscription", label: "اشتراک", icon: "💳" },
  { href: "/panel/settings", label: "تنظیمات و پرداخت", icon: "⚙️" },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/panel");
  const { count } = await db().from("businesses").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  if (!count) redirect("/start");

  let expired = false;
  const { required } = await getSubSettings();
  if (required) {
    const { data: b } = await db().from("businesses").select("subscription_ends_at").eq("owner_id", user.id).order("created_at").limit(1).maybeSingle();
    expired = !isActive(b?.subscription_ends_at);
  }
  return (
    <Shell title="پنل مجموعه" items={ITEMS} user={user.name || user.phone}>
      {expired && (
        <Link className="notice bad" href="/panel/subscription" style={{ display: "block", marginBottom: 16 }}>
          اشتراک شما فعال نیست و مجموعه‌ی شما در لیست نمایش داده نمی‌شود. برای فعال‌سازی یا تمدید اینجا بزنید.
        </Link>
      )}
      {children}
    </Shell>
  );
}
