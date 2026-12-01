import type { NextConfig } from "next";

// cacheComponents sengaja dimatikan: halaman LaporWarga hampir semuanya
// bergantung pada sesi login dan data terbaru, jadi dirender per request.
const nextConfig: NextConfig = {
  // Supaya dev server bisa dibuka lewat Cloudflare Quick Tunnel (hanya berlaku saat `next dev`).
  allowedDevOrigins: ["*.trycloudflare.com"],
  experimental: {
    serverActions: {
      // Maks. 3 foto yang sudah dikompres di browser (~1 MB/foto) + field form.
      bodySizeLimit: "4mb",
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
