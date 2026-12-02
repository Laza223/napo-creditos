import type { NextConfig } from "next";

// Demo 100% del lado del cliente (datos en localStorage): sin Cache Components.
// Cuando se conecte Supabase se evalúa activarlo junto con partialPrefetching.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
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
