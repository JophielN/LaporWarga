import type { NextConfig } from "next";

// cacheComponents sengaja dimatikan: halaman LaporWarga hampir semuanya
// bergantung pada sesi login dan data terbaru, jadi dirender per request.
const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Maks. 3 foto yang sudah dikompres di browser (~1 MB/foto) + field form.
      bodySizeLimit: "4mb",
    },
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
