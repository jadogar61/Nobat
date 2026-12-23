import { BottomNav, InstallBanner, SiteHeader } from "@/components/SiteChrome";
import { getPublicConfig } from "@/lib/config";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { supportPhone } = await getPublicConfig();
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      {supportPhone && (
        <footer className="wrap" style={{ padding: "8px 16px 28px", textAlign: "center" }}>
          <a className="mute" href={`tel:${supportPhone}`}>
            📞 تماس با پشتیبانی: <span className="ltr num">{supportPhone}</span>
          </a>
        </footer>
      )}
      <BottomNav />
      <InstallBanner />
    </>
  );
}
