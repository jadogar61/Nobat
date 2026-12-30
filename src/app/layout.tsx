import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { getPublicConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getPublicConfig();
  return {
    title: { default: `${name} — نوبت‌دهی آنلاین برای همه‌ی مشاغل`, template: `%s | ${name}` },
    description: "نوبت‌دهی آنلاین برای آرایشگاه، دندانپزشک، کارواش، وکیل و ده‌ها شغل دیگر؛ ساعت خالی را ببینید و با بیعانه‌ی کوچک نوبتتان را قطعی کنید.",
    applicationName: name,
    appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0b7f7a" },
    { media: "(prefers-color-scheme: dark)", color: "#0e171c" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const config = await getPublicConfig();
  return (
    <html lang="fa" dir="rtl">
      <head>
        {/* فونت بعد از بالا آمدن صفحه و بدون مسدود کردن آن بارگذاری می‌شود (گوگل‌فونت از ایران کند است) */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('load',function(){setTimeout(function(){var l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Lalezar&family=Vazirmatn:wght@400;500;600;700&display=swap';document.head.appendChild(l)},50)})",
          }}
        />
      </head>
      <body>
        <Providers config={config}>{children}</Providers>
      </body>
    </html>
  );
}
