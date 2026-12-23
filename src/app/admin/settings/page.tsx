import AdminGeneral from "@/components/admin/AdminGeneral";
import AdminSettings from "@/components/admin/AdminSettings";
import AdminSubscription from "@/components/admin/AdminSubscription";

export const metadata = { title: "تنظیمات" };

export default function Page() {
  return (
    <div className="stack" style={{ gap: 24 }}>
      <h1 style={{ fontSize: 32 }}>تنظیمات</h1>
      <AdminGeneral />
      <AdminSettings />
      <AdminSubscription />
    </div>
  );
}
