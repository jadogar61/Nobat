import { BottomNav, InstallBanner, SiteHeader } from "@/components/SiteChrome";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <BottomNav />
      <InstallBanner />
    </>
  );
}
