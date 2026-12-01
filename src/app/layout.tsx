import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Public_Sans } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

// Gaya "Papan Warga": judul memakai huruf rambu yang ramping, teks memakai huruf layanan publik.
const display = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});
const body = Public_Sans({
  variable: "--font-public",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "LaporWarga", template: "%s · LaporWarga" },
  description: "Laporkan kejadian dan keluhan di lingkunganmu, lalu pantau sampai selesai ditangani.",
  applicationName: "LaporWarga",
  appleWebApp: { capable: true, title: "LaporWarga", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#15211b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas pb-16 font-sans text-ink md:pb-0">
        <PwaRegister />
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="border-t-2 border-ink py-6 text-center font-display text-sm font-semibold uppercase tracking-[0.12em] text-ink-muted">
          LaporWarga · suara warga, ditindaklanjuti
        </footer>
      </body>
    </html>
  );
}
