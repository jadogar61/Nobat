import { MyAppointments } from "@/components/MyAppointments";

export const metadata = { title: "نوبت‌های من" };

export default function MyPage() {
  return (
    <div className="wrap page">
      <MyAppointments />
    </div>
  );
}
