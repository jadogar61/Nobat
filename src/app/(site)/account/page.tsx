"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useMe } from "@/components/hooks";
import { useToast } from "@/components/Providers";
import { Loading } from "@/components/ui";

export default function AccountPage() {
  const { user, loading } = useMe();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");

  useEffect(() => setName(user?.name ?? ""), [user]);

  if (loading) return <div className="wrap-sm page"><Loading rows={2} /></div>;
  if (!user) {
    return (
      <div className="wrap-sm page">
        <div className="empty">
          <div className="big" aria-hidden>👤</div>
          <strong>وارد حساب خود نشده‌اید</strong>
          <Link className="btn" href="/login?next=/account">ورود با شماره موبایل</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap-sm page stack">
      <h1 style={{ fontSize: 32 }}>حساب من</h1>
      <div className="card stack">
        <div className="field">
          <label>شماره‌ی موبایل</label>
          <input className="input num" dir="ltr" value={user.phone} readOnly />
        </div>
        <div className="field">
          <label htmlFor="nm">نام</label>
          <input id="nm" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button
          className="btn"
          disabled={name.trim().length < 2 || name === user.name}
          onClick={async () => {
            try {
              await api("/api/auth/profile", { method: "PATCH", json: { name } });
              toast.ok("نام ذخیره شد");
              router.refresh();
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
        >
          ذخیره
        </button>
      </div>

      <div className="card stack">
        <h3>کسب‌وکار دارید؟</h3>
        <p className="mute">نوبت‌های مجموعه‌تان را آنلاین بگیرید و بیعانه را مستقیم به حساب خودتان دریافت کنید.</p>
        {user.hasBusiness ? (
          <Link className="btn soft" href="/panel">ورود به پنل مجموعه</Link>
        ) : (
          <Link className="btn soft" href="/start">ثبت کسب‌وکار</Link>
        )}
        {user.role === "admin" && <Link className="btn ghost" href="/admin">پنل مدیریت کل</Link>}
      </div>

      <button
        className="btn ghost"
        onClick={async () => {
          await api("/api/auth/logout", { method: "POST" });
          router.replace("/");
          router.refresh();
        }}
      >
        خروج از حساب
      </button>
    </div>
  );
}
