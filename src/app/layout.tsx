import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

// Gaya "Utas Warga": IBM Plex Sans untuk teks, IBM Plex Mono untuk nomor tiket dan jarak.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: { default: "LaporWarga", template: "%s | LaporWarga" },
  description: "Laporkan kejadian dan keluhan di lingkunganmu, lalu pantau sampai selesai ditangani.",
  applicationName: "LaporWarga",
  appleWebApp: { capable: true, title: "LaporWarga", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#12805e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${plex.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col pb-24 font-sans text-ink md:pb-0">
        <PwaRegister />
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="py-6 text-center text-sm text-ink-subtle">
          <span className="font-mono text-brand-700">LW</span> LaporWarga, suara warga yang ditindaklanjuti
        </footer>
      </body>
    </html>
  );
}
