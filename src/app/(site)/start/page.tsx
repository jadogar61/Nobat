import { StartBusiness } from "@/components/StartBusiness";

export const metadata = { title: "ثبت کسب‌وکار" };

export default function StartPage() {
  return (
    <div className="wrap page" style={{ maxWidth: 880 }}>
      <StartBusiness />
    </div>
  );
}
