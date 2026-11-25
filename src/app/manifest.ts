import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LaporWarga",
    short_name: "LaporWarga",
    description: "Laporkan kejadian dan keluhan di lingkunganmu, lalu pantau sampai selesai ditangani.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8f6",
    theme_color: "#10664d",
    categories: ["government", "utilities"],
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Buat laporan", url: "/lapor" },
      { name: "Laporan publik", url: "/laporan" },
    ],
  };
}
