import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendUrl = process.env.BACKEND_URL || "http://localhost:4000";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  outputFileTracingRoot: path.join(here, "../.."),
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${backendUrl}/api/auth/:path*`,
      },
      {
        source: "/api/playlists/:path*",
        destination: `${backendUrl}/api/playlists/:path*`,
      },
      {
        source: "/api/likes/:path*",
        destination: `${backendUrl}/api/likes/:path*`,
      },
      {
        source: "/api/history/:path*",
        destination: `${backendUrl}/api/history/:path*`,
      },
      {
        source: "/api/lyrics/:path*",
        destination: `${backendUrl}/api/lyrics/:path*`,
      },
      {
        source: "/api/import/:path*",
        destination: `${backendUrl}/api/import/:path*`,
      },
      {
        source: "/api/account/:path*",
        destination: `${backendUrl}/api/account/:path*`,
      },
      {
        source: "/api/profile/:path*",
        destination: `${backendUrl}/api/profile/:path*`,
      },
      {
        source: "/api/telemetry/:path*",
        destination: `${backendUrl}/api/telemetry/:path*`,
      },
    ];
  },
};

export default nextConfig;
