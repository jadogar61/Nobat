import AdminSettings from "@/components/admin/AdminSettings";
import AdminSubscription from "@/components/admin/AdminSubscription";

export const metadata = { title: "کمیسیون و اشتراک" };

export default function Page() {
  return (
    <div className="stack" style={{ gap: 24 }}>
      <AdminSettings />
      <AdminSubscription />
    </div>
  );
}
