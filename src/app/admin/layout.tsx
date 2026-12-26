import { redirect } from "next/navigation";
import { Shell, type NavItem } from "@/components/Shell";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "مدیریت کل", template: "%s | مدیریت کل" } };

const ITEMS: NavItem[] = [
  { href: "/admin", label: "نمای کلی", icon: "📊", exact: true },
  { href: "/admin/businesses", label: "کسب‌وکارها", icon: "🏪" },
  { href: "/admin/categories", label: "دسته‌ها و قالب‌ها", icon: "🧩" },
  { href: "/admin/ads", label: "تبلیغات", icon: "📣" },
  { href: "/admin/reviews", label: "نظرها", icon: "💬" },
  { href: "/admin/payments", label: "مالی و بازگشت وجه", icon: "💳" },
  { href: "/admin/settlements", label: "تسویه با کسب‌وکارها", icon: "🧾" },
  { href: "/admin/settings", label: "تنظیمات", icon: "⚙️" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") redirect("/");
  return (
    <Shell title="مدیریت کل" items={ITEMS} user={user.name || user.phone}>
      {children}
    </Shell>
  );
}
