import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Development only: keep the indicator clear of the journey HUD (bottom left).
  devIndicators: { position: "bottom-right" },
  images: { formats: ["image/avif", "image/webp"] },
  sassOptions: { loadPaths: [path.join(process.cwd(), "src")] },
  async headers() {
    return [
      {
        source: "/models/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
