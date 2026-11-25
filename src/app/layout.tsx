import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "LaporWarga", template: "%s · LaporWarga" },
  description: "Laporkan kejadian dan keluhan di lingkunganmu, lalu pantau sampai selesai ditangani.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-black/5 py-6 text-center text-sm text-neutral-500">
          LaporWarga · Suara warga, ditindaklanjuti.
        </footer>
      </body>
    </html>
  );
}
