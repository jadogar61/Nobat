export const metadata = { title: "آفلاین" };

export default function Offline() {
  return (
    <div className="wrap-sm page">
      <div className="empty" style={{ marginTop: "12vh" }}>
        <div className="big" aria-hidden>📡</div>
        <h1 style={{ fontSize: 30 }}>اینترنت شما قطع است</h1>
        <p>برای دیدن ساعت‌های خالی و رزرو نوبت به اینترنت نیاز است. اتصال را بررسی کنید و دوباره تلاش کنید.</p>
      </div>
    </div>
  );
}
