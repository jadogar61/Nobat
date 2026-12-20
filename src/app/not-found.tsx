import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap-sm page">
      <div className="empty" style={{ marginTop: "12vh" }}>
        <div className="big" aria-hidden>🧭</div>
        <h1 style={{ fontSize: 30 }}>این صفحه پیدا نشد</h1>
        <p>نشانی را بررسی کنید یا از صفحه‌ی اصلی دوباره شروع کنید.</p>
        <Link className="btn" href="/">صفحه‌ی اصلی</Link>
      </div>
    </div>
  );
}
