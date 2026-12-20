import { redirect } from "next/navigation";
import { Shell, type NavItem } from "@/components/Shell";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "پنل مجموعه", template: "%s | پنل مجموعه" } };

const ITEMS: NavItem[] = [
  { href: "/panel", label: "داشبورد", icon: "📊", exact: true },
  { href: "/panel/appointments", label: "نوبت‌ها", icon: "🗓️" },
  { href: "/panel/services", label: "خدمات", icon: "🧾" },
  { href: "/panel/staff", label: "پرسنل", icon: "👥" },
  { href: "/panel/hours", label: "ساعت کاری", icon: "⏰" },
  { href: "/panel/settings", label: "تنظیمات و پرداخت", icon: "⚙️" },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/panel");
  const { count } = await db().from("businesses").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  if (!count) redirect("/start");
  return (
    <Shell title="پنل مجموعه" items={ITEMS} user={user.name || user.phone}>
      {children}
    </Shell>
  );
}
