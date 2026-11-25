import type { NextConfig } from "next";

// cacheComponents sengaja dimatikan: halaman LaporWarga hampir semuanya
// bergantung pada sesi login dan data terbaru, jadi dirender per request.
const nextConfig: NextConfig = {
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
